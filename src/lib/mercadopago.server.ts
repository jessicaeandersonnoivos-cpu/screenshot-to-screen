import { WebhookSignatureValidator, InvalidWebhookSignatureError } from "mercadopago";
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
  total_paid_amount?: string | number;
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
      paid_amount?: string | number;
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
      payment_method: {
        not_allowed_types: ["ticket", "debit_card"],
      },
      online: {
        success_url: `${returnBase}&outcome=success`,
        pending_url: `${returnBase}&outcome=pending`,
        failure_url: `${returnBase}&outcome=failure`,
        auto_return: "approved",
      },
    },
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

export async function fetchMpOrder(orderId: string, transparent = false): Promise<MpOrderResponse | null> {
  const token = transparent ? process.env["MERCADO_PAGO_TRANSPARENT_ACCESS_TOKEN"]?.trim() : getAccessToken();
  if (!token) throw new Error("Credencial de consulta indisponível.");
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
  transparent?: boolean;
}): boolean {
  const secret = process.env[params.transparent ? "MERCADO_PAGO_TRANSPARENT_WEBHOOK_SECRET" : "MERCADO_PAGO_WEBHOOK_SECRET"]?.trim();
  const reject = (reason: string): false => {
    console.warn("MP webhook authentication rejected", { integration: params.transparent ? "transparent" : "pro", reason });
    return false;
  };
  if (!secret) return reject("missing_secret");
  if (!params.xSignature) return reject("missing_signature_header");
  if (!params.xRequestId) return reject("missing_request_id_header");
  if (!params.dataId) return reject("missing_data_id_query");

  const parts = Object.fromEntries(
    params.xSignature.split(",").map((part) => {
      const [k, v] = part.split("=");
      return [k?.trim() ?? "", v?.trim() ?? ""];
    }),
  );
  const ts = parts["ts"];
  const v1 = parts["v1"];
  if (!ts || !/^\d+$/.test(ts) || !v1 || !/^[a-fA-F0-9]{64}$/.test(v1)) return reject("malformed_signature");

  if (params.transparent) {
    try {
      WebhookSignatureValidator.validate({
        secret, dataId: params.dataId.toLowerCase(), xRequestId: params.xRequestId,
        xSignature: params.xSignature,
      });
      return true;
    } catch (error) {
      if (error instanceof InvalidWebhookSignatureError) {
        // Diagnostics only: never authorize using an alternative manifest or secret.
        const matches = (key: string | undefined, id: string): boolean => {
          if (!key) return false;
          const manifest = `id:${id};request-id:${params.xRequestId};ts:${ts};`;
          const digest = createHmac("sha256", key).update(manifest).digest();
          return timingSafeEqual(Buffer.from(v1, "hex"), digest);
        };
        const id = params.dataId;
        const legacySecret = process.env.MERCADO_PAGO_WEBHOOK_SECRET?.trim();
        console.warn("MP webhook signature diagnostic", {
          rawIdMatches: matches(secret, id),
          lowercaseIdMatches: matches(secret, id.toLowerCase()),
          legacyRawIdMatches: matches(legacySecret, id),
          legacyLowercaseIdMatches: matches(legacySecret, id.toLowerCase()),
          idHasUppercase: id !== id.toLowerCase(),
          timestampDigits: ts.length,
          legacySecretConfigured: Boolean(legacySecret),
        });
        return reject("sdk_signature_rejected");
      }
      return reject("sdk_validation_error");
    }
  }

  const manifest = `id:${params.dataId.toLowerCase()};request-id:${params.xRequestId};ts:${ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest("hex");

  const a = Buffer.from(v1, "hex");
  const b = Buffer.from(expected, "hex");
  if (a.length !== b.length) return reject("signature_length_mismatch");
  return timingSafeEqual(a, b) || reject("signature_mismatch");
}

export async function syncMpOrderToContribution(orderId: string, transparent = false): Promise<{
  synced: boolean;
  status: "pending" | "confirmed" | "cancelled";
  mpStatus?: string | undefined;
}> {
  const order = await fetchMpOrder(orderId, transparent);
  if (!order) {
    return { synced: false, status: "pending" };
  }

  const externalRef = order.external_reference;
  if (!externalRef) {
    return { synced: false, status: "pending" };
  }

  const { data: contribution, error: findErr } = await supabaseAdmin
    .from("contributions")
    .select("id, txid, amount, currency, status, mp_order_id, payment_method, provider, mp_status")
    .eq("txid", externalRef)
    .maybeSingle();

  if (findErr) throw findErr;
  if (!contribution || contribution.provider !== "mercadopago" ||
      transparent !== ["pix_transparent", "card_transparent"].includes(contribution.payment_method ?? "") ||
      order.id !== orderId.trim() || contribution.mp_order_id !== order.id) {
    return { synced: false, status: "pending" };
  }

  const orderStatus = (order.status ?? "").toLowerCase();
  const payments = order.transactions?.payments ?? [];
  const approved = payments.filter(p =>
    ["processed", "approved", "accredited"].includes((p.status ?? "").toLowerCase()) &&
    !["refunded", "charged_back", "partially_refunded"].includes((p.status_detail ?? "").toLowerCase())
  );
  const cents = (value: unknown): number => {
    if (typeof value !== "number" && typeof value !== "string") return NaN;
    if (typeof value === "string" && !/^\d+(\.\d{1,2})?$/.test(value)) return NaN;
    const n = Number(value);
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : NaN;
  };
  const expected = cents(contribution.amount);
  const paid = approved.reduce((sum, p) => sum + cents(p.paid_amount), 0);
  const reportedPaid = order.total_paid_amount == null ? paid : cents(order.total_paid_amount);
  const currencyMatches = (contribution.currency || "BRL").toUpperCase() === "BRL" &&
    (!order.currency || order.currency.toUpperCase() === "BRL");
  const isPaid = expected > 0 && cents(order.total_amount) === expected &&
    paid === expected && reportedPaid === expected && currencyMatches &&
    approved.length > 0 && ["processed", "paid"].includes(orderStatus) &&
    (order.status_detail ?? "").toLowerCase() === "accredited";

  const reversalStates = ["refunded", "charged_back", "partially_refunded", "chargeback"];
  const isReversed = [orderStatus, (order.status_detail ?? "").toLowerCase()].some(s => reversalStates.includes(s)) || payments.some(p => [p.status, p.status_detail].some(s => reversalStates.includes((s ?? "").toLowerCase())));
  if (contribution.mp_status === "reversal_detected" && !isReversed) {
    return { synced: true, status: "cancelled", mpStatus: order.status };
  }
  if (contribution.status === "confirmed" && !isReversed) {
    return { synced: true, status: "confirmed", mpStatus: order.status };
  }

  const payment = approved[0] ?? payments[payments.length - 1];
  const paymentMethod = payment?.payment_method?.type ?? payment?.payment_method?.id ?? "mercadopago";
  const isCancelled = ["canceled", "cancelled", "expired", "refunded"].includes(orderStatus) || (transparent && orderStatus === "failed");
  const nextStatus = isReversed ? "cancelled" : isPaid ? "confirmed" : isCancelled ? "cancelled" : "pending";
  // Do not overwrite a concurrent confirmation or a different order.
  const { data: updated, error: updErr } = await supabaseAdmin
    .from("contributions")
    .update({
      status: nextStatus,
      ...(nextStatus === "confirmed" ? { confirmed_at: new Date().toISOString() } : {}),
      mp_status: isReversed ? "reversal_detected" : order.status ?? "pending",
      payment_method: transparent ? contribution.payment_method : paymentMethod,
    })
    .eq("id", contribution.id)
    .eq("mp_order_id", order.id)
    .eq("status", contribution.status)
    .filter("mp_status", contribution.mp_status == null ? "is" : "eq", contribution.mp_status == null ? null : contribution.mp_status)
    .select("status")
    .maybeSingle();

  if (updErr) throw updErr;
  if (updated?.status === nextStatus) {
    return { synced: true, status: nextStatus, mpStatus: order.status };
  }
  const { data: current, error: readErr } = await supabaseAdmin
    .from("contributions")
    .select("status, mp_status")
    .eq("id", contribution.id)
    .eq("mp_order_id", order.id)
    .maybeSingle();
  if (readErr) throw readErr;
  if (current?.mp_status === "reversal_detected") {
    return { synced: true, status: "cancelled", mpStatus: order.status };
  }
  if (current?.status === "confirmed" && !isReversed) {
    return { synced: true, status: "confirmed", mpStatus: order.status };
  }
  throw new Error("Mercado Pago: contribution update not applied");
}
