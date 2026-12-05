import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { generateTxid } from "./pix";

const createOrderInput = z.object({
  giftId: z.string().uuid().nullable().optional(),
  customAmount: z.number().min(1).max(100000).optional(),
  kind: z.enum(["gift", "contribution"]),
  guestName: z.string().trim().min(2, "Informe seu nome").max(120),
  guestEmail: z.string().trim().email("Informe um e-mail válido").max(160),
  guestMessage: z.string().trim().max(600).optional(),
  clientOrigin: z.string().optional(),
  intentId: z.string().uuid().optional(),
});

export const createMercadoPagoOrder = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => createOrderInput.parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { createMpOrder, resolveReturnOrigin } = await import("./mercadopago.server");

    let amount: number;
    let giftTitle: string;
    let giftId: string | null = null;

    if (data.giftId) {
      const { data: gift, error: giftErr } = await supabaseAdmin
        .from("gifts")
        .select("id, title, suggested_amount, is_active")
        .eq("id", data.giftId)
        .single();

      if (giftErr || !gift || !gift.is_active) {
        throw new Error("Presente não encontrado ou indisponível.");
      }
      amount = Number(gift.suggested_amount);
      giftTitle = gift.title;
      giftId = gift.id;
    } else {
      if (!data.customAmount || !Number.isFinite(data.customAmount) || data.customAmount < 1) {
        throw new Error("Informe um valor válido a partir de R$ 1,00.");
      }
      amount = Math.round(data.customAmount * 100) / 100;
      giftTitle = data.kind === "gift" ? "Presente com valor personalizado" : "Contribuição para o casamento";
    }

    const txid = generateTxid("MP");
    const idempotencyKey = data.intentId ?? crypto.randomUUID();

    const { data: created, error: insertErr } = await supabaseAdmin
      .from("contributions")
      .insert({
        txid,
        gift_id: giftId,
        gift_title: giftTitle,
        kind: data.kind,
        guest_name: data.guestName,
        guest_email: data.guestEmail,
        guest_message: data.guestMessage || null,
        amount,
        status: "pending",
        provider: "mercadopago",
        payment_method: "mercadopago",
        idempotency_key: idempotencyKey,
        currency: "BRL",
      })
      .select("id, txid")
      .single();

    let inserted = created;
    if (insertErr?.code === "23505") {
      const { data: existing, error } = await supabaseAdmin.from("contributions")
        .select("id, txid, gift_id, kind, guest_name, guest_email, guest_message, amount, status, provider")
        .eq("idempotency_key", idempotencyKey).maybeSingle();
      if (error || !existing || existing.provider !== "mercadopago" || existing.status !== "pending" ||
          existing.gift_id !== giftId || existing.kind !== data.kind || Number(existing.amount) !== amount ||
          existing.guest_name !== data.guestName || existing.guest_email !== data.guestEmail ||
          existing.guest_message !== (data.guestMessage || null)) {
        throw new Error("Esta intenção de pagamento não pode ser reutilizada.");
      }
      inserted = { id: existing.id, txid: existing.txid };
    }
    if (!inserted) {
      console.error("Failed to insert pending contribution:", insertErr);
      throw new Error("Não foi possível registrar a intenção de pagamento. Tente novamente.");
    }

    try {
      const returnOrigin = resolveReturnOrigin(data.clientOrigin);
      const mpResult = await createMpOrder({
        externalReference: inserted.txid,
        idempotencyKey,
        title: giftTitle,
        amount,
        payerEmail: data.guestEmail,
        payerName: data.guestName,
        returnOrigin,
      });

      const { data: linked, error: linkErr } = await supabaseAdmin
        .from("contributions")
        .update({
          mp_order_id: mpResult.orderId,
          mp_status: mpResult.rawStatus,
        })
        .eq("id", inserted.id)
        .eq("status", "pending")
        .select("id")
        .maybeSingle();

      if (linkErr || !linked) {
        throw new Error("Não foi possível vincular a ordem à contribuição. O checkout não foi disponibilizado.");
      }

      return {
        txid: inserted.txid,
        orderId: mpResult.orderId,
        checkoutUrl: mpResult.checkoutUrl,
      };
    } catch (err) {
      // Keep the intention pending so an ambiguous network failure can be retried with the same key.
      throw err;
    }
  });

const verifyOrderInput = z.object({
  ref: z.string().trim().min(4).max(64),
});

export const verifyMercadoPagoOrder = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => verifyOrderInput.parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { syncMpOrderToContribution } = await import("./mercadopago.server");

    const { data: contribution } = await supabaseAdmin
      .from("contributions")
      .select("txid, status, mp_order_id, gift_title, amount, payment_method")
      .eq("txid", data.ref)
      .maybeSingle();

    if (!contribution) {
      return { found: false as const, status: "pending" as const };
    }

    if (contribution.status === "confirmed") {
      return {
        found: true as const,
        status: "confirmed" as const,
        giftTitle: contribution.gift_title,
        amount: Number(contribution.amount),
      };
    }

    if (contribution.mp_order_id) {
      const result = await syncMpOrderToContribution(contribution.mp_order_id, ["pix_transparent", "card_transparent"].includes(contribution.payment_method ?? ""));
      return {
        found: true as const,
        status: result.status,
        giftTitle: contribution.gift_title,
        amount: Number(contribution.amount),
      };
    }

    return {
      found: true as const,
      status: (contribution.status as "pending" | "confirmed" | "cancelled") ?? "pending",
      giftTitle: contribution.gift_title,
      amount: Number(contribution.amount),
    };
  });