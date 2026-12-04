import { createHmac, timingSafeEqual } from "crypto";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const MP_API_BASE = "https://api.mercadopago.com";
const PUBLISHED_ORIGIN = "https://pixel-perfect-picture-match-112.lovable.app";
const PREVIEW_WEBHOOK_URL =
  "https://project--1b8a16ea-1753-4cb4-bbc4-561c0a36fefc-dev.lovable.app/api/public/mercadopago-webhook";
const PROD_WEBHOOK_URL =
  "https://project--1b8a16ea-1753-4cb4-bbc4-561c0a36fefc.lovable.app/api/public/mercadopago-webhook";

function getAccessToken(): string {
  const token = process.env["MERCADO_PAGO_ACCESS_TOKEN"]?.trim();
  if (!token) {
    throw new Error("Credencial MERCADO_PAGO_ACCESS_TOKEN não configurada no servidor.");
  }
  return token;
}

export function resolveReturnOrigin(clientOrigin?: string): string {
  if (clientOrigin) {
    try {
      const url = new URL(clientOrigin);
      if (
        url.protocol === "https:" &&
        !url.hostname.startsWith("id-preview--") &&
        url.hostname === new URL(PUBLISHED_ORIGIN).hostname
      ) {
        return url.origin;
      }
    } catch {
      // fallback to published origin
    }
  }
  return PUBLISHED_ORIGIN;
}

export function resolveNotificationUrl(): string {
  const env = process.env["NODE_ENV"];
  return env === "production" ? PROD_WEBHOOK_URL : PREVIEW_WEBHOOK_URL;
}

export interface MpOrderResponse {
  id: string;
  status?: string;
  status_detail?: string;
  external_reference?: string;
  total_amount?: string | number;
  currency?: string;
  checkout_url?: string;
  integration_data?: {
    checkout_url?: string;
  };
  transactions?: {
    payments?: Array<{
      id?: string;
      status?: string;
      status_detail?: string;
      amount?: string | number;
      payment_method?: {
        id?: string;
        type?: string;
      };
    }>;
  };
}

export async function createMpOrder(params: {
  externalReference: string;
  idempotencyKey: string;
  title: string;
  amount: number;
  payerEmail: string;
  payerName: string;
  returnOrigin: string;
}): Promise<{ orderId: string; checkoutUrl: string; rawStatus: string }> {
  const token = getAccessToken();
  const formattedAmount = (Math.round(params.amount * 100) / 100).toFixed(2);
  const returnBase = `${params.returnOrigin}/presentes?mp_return=1&ref=${encodeURIComponent(params.externalReference)}`;

  const body = {
    type: "online",
    processing_mode: "manual",
    total_amount: formattedAmount,
    external_reference: params.externalReference,
    description: params.title.slice(0, 120),
    payer: {
      email: params.payerEmail,
      first_name: params.payerName.split(" ")[0]?.slice(0, 60) || params.payerName.slice(0, 60),
    },
    items: [
      {
        title: params.title.slice(0, 120),
        unit_price: formattedAmount,
        quantity: 1,
      },
    ],
    config: {
      online: {
        success_url: `${returnBase}&outcome=success`,
        pending_url: `${returnBase}&outcome=pending`,
        failure_url: `${returnBase}&outcome=failure`,
        auto_return: "approved",
      },
    },
    notification_url: resolveNotificationUrl(),
  };

  const res = await fetch(`${MP_API_BASE}/v1/orders`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": params.idempotencyKey,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error(`Mercado Pago POST /v1/orders failed [${res.status}]:`, errText);
    let diagnostic = "";
    try {
      const parsed = JSON.parse(errText);
      const code = parsed.code ?? parsed.error ?? parsed.errors?.[0]?.code;
      if (typeof code === "string" && /^[a-zA-Z0-9_.-]{1,100}$/.test(code)) diagnostic = `; código ${code}`;
    } catch { /* keep generic error */ }
    throw new Error(`Não foi possível iniciar o pagamento no Mercado Pago (erro ${res.status}${diagnostic}).`);
  }

  const data = (await res.json()) as MpOrderResponse;
  const checkoutUrl = data.checkout_url ?? data.integration_data?.checkout_url;

  if (!data.id || !checkoutUrl) {
    console.error("Mercado Pago order missing id or checkout_url:", JSON.stringify({ id: data.id, status: data.status }));
    throw new Error("O Mercado Pago não retornou a URL de checkout para esta ordem.");
  }

  return {
    orderId: data.id,
    checkoutUrl,
    rawStatus: data.status ?? "created",
  };
}

export async function fetchMpOrder(orderId: string): Promise<MpOrderResponse | null> {
  const token = getAccessToken();
  const safeId = orderId.trim();
  if (!/^[A-Za-z0-9_-]{4,64}$/.test(safeId)) return null;

  const res = await fetch(`${MP_API_BASE}/v1/orders/${encodeURIComponent(safeId)}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  if (res.status === 404) return null;
  if (!res.ok) {
    const errText = await res.text();
    console.error(`Mercado Pago GET /v1/orders/${safeId} failed [${res.status}]:`, errText);
    throw new Error(`Erro ao consultar ordem no Mercado Pago [${res.status}]`);
  }

  return (await res.json()) as MpOrderResponse;
}

export function verifyWebhookSignature(params: {
  xSignature: string | null;
  xRequestId: string | null;
  dataId: string | null;
}): boolean {
  const secret = process.env["MERCADO_PAGO_WEBHOOK_SECRET"];
  if (!secret) {
    // No webhook secret configured; rely on direct GET /v1/orders/{id} verification against Mercado Pago API.
    return true;
  }
  if (!params.xSignature || !params.xRequestId || !params.dataId) {
    return false;
  }

  const parts = Object.fromEntries(
    params.xSignature.split(",").map((part) => {
      const [k, v] = part.split("=");
      return [k?.trim() ?? "", v?.trim() ?? ""];
    }),
  );
  const ts = parts["ts"];
  const v1 = parts["v1"];
  if (!ts || !v1) return false;

  const manifest = `id:${params.dataId};request-id:${params.xRequestId};ts:${ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest("hex");

  const a = Buffer.from(v1, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function syncMpOrderToContribution(orderId: string): Promise<{
  synced: boolean;
  status: "pending" | "confirmed" | "cancelled";
  mpStatus?: string;
}> {
  const order = await fetchMpOrder(orderId);
  if (!order) {
    return { synced: false, status: "pending" };
  }

  const externalRef = order.external_reference;
  if (!externalRef) {
    return { synced: false, status: "pending" };
  }

  const { data: contribution, error: findErr } = await supabaseAdmin
    .from("contributions")
    .select("id, txid, amount, currency, status, mp_order_id")
    .eq("txid", externalRef)
    .maybeSingle();

  if (findErr || !contribution) {
    return { synced: false, status: "pending" };
  }

  // Already finalized: prevent duplicate confirmations
  if (contribution.status === "confirmed") {
    return { synced: true, status: "confirmed", mpStatus: order.status ?? "processed" };
  }

  const mpAmount = Number(order.total_amount ?? 0);
  const expectedAmount = Number(contribution.amount);
  const amountMatches = Math.abs(mpAmount - expectedAmount) < 0.01;
  const currencyMatches = !order.currency || order.currency.toUpperCase() === (contribution.currency || "BRL").toUpperCase();

  const firstPayment = order.transactions?.payments?.[0];
  const paymentMethod =
    firstPayment?.payment_method?.type ??
    firstPayment?.payment_method?.id ??
    "mercadopago";

  const orderStatus = (order.status ?? "").toLowerCase();
  const paymentStatus = (firstPayment?.status ?? "").toLowerCase();

  const isPaid =
    amountMatches &&
    currencyMatches &&
    (orderStatus === "processed" ||
      orderStatus === "paid" ||
      paymentStatus === "processed" ||
      paymentStatus === "approved" ||
      paymentStatus === "accredited");

  const isCancelled =
    orderStatus === "canceled" ||
    orderStatus === "cancelled" ||
    orderStatus === "failed" ||
    orderStatus === "expired" ||
    orderStatus === "refunded" ||
    paymentStatus === "rejected" ||
    paymentStatus === "cancelled" ||
    paymentStatus === "failed";

  if (isPaid) {
    const { error: updErr } = await supabaseAdmin
      .from("contributions")
      .update({
        status: "confirmed",
        confirmed_at: new Date().toISOString(),
        mp_order_id: order.id,
        mp_status: order.status ?? paymentStatus ?? "processed",
        payment_method: paymentMethod,
      })
      .eq("id", contribution.id)
      .eq("status", "pending");

    if (updErr) throw updErr;
    return { synced: true, status: "confirmed", mpStatus: order.status ?? "processed" };
  }

  if (isCancelled) {
    const { error: updErr } = await supabaseAdmin
      .from("contributions")
      .update({
        status: "cancelled",
        mp_order_id: order.id,
        mp_status: order.status ?? paymentStatus ?? "cancelled",
        payment_method: paymentMethod,
      })
      .eq("id", contribution.id)
      .eq("status", "pending");

    if (updErr) throw updErr;
    return { synced: true, status: "cancelled", mpStatus: order.status ?? "cancelled" };
  }

  // Still pending: keep updated metadata
  await supabaseAdmin
    .from("contributions")
    .update({
      mp_order_id: order.id,
      mp_status: order.status ?? "pending",
      payment_method: paymentMethod,
    })
    .eq("id", contribution.id)
    .eq("status", "pending");

  return { synced: true, status: "pending", mpStatus: order.status ?? "pending" };
}