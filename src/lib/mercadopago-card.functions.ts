import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { generateTxid } from "./pix";

const input = z.object({
  giftId: z.string().uuid().nullable().optional(),
  customAmount: z.number().finite().min(1).max(100000).optional(),
  kind: z.enum(["gift", "contribution"]),
  guestName: z.string().trim().min(2).max(120),
  guestEmail: z.string().trim().email().max(160),
  guestMessage: z.string().trim().max(600).optional(),
  intentId: z.string().uuid(),
  cardToken: z.string().min(8).max(256),
  paymentMethodId: z.string().regex(/^[a-z0-9_]{1,40}$/),
  installments: z.number().int().min(1).max(12),
});

export const createTransparentCard = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => input.parse(data))
  .handler(async ({ data }) => {
    if (process.env["MERCADO_PAGO_TRANSPARENT_ENABLED"] !== "true" ||
        !process.env["MERCADO_PAGO_TRANSPARENT_ACCESS_TOKEN"]?.trim()) {
      throw new Error("Checkout Transparente ainda não disponível.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { createTransparentCardOrder } = await import("./mercadopago-card.server");
    let amount = data.customAmount;
    let title = data.kind === "gift" ? "Presente personalizado" : "Contribuição para o casamento";
    const giftId = data.giftId ?? null;
    if (giftId) {
      const { data: gift, error } = await supabaseAdmin.from("gifts")
        .select("title, suggested_amount, is_active").eq("id", giftId).single();
      if (error || !gift?.is_active) throw new Error("Presente indisponível.");
      amount = Number(gift.suggested_amount);
      title = gift.title;
    }
    if (amount === undefined || !Number.isFinite(amount) || amount < 1 || amount > 100000) {
      throw new Error("Valor inválido.");
    }
    amount = Math.round(amount * 100) / 100;
    const message = data.guestMessage || null;
    const { data: created, error: insertError } = await supabaseAdmin.from("contributions")
      .insert({
        txid: generateTxid("MP"), gift_id: giftId, gift_title: title, kind: data.kind,
        guest_name: data.guestName, guest_email: data.guestEmail, guest_message: message,
        amount, currency: "BRL", status: "pending", provider: "mercadopago",
        payment_method: "card_transparent", idempotency_key: data.intentId,
      }).select("id, txid").single();
    let contribution = created;
    if (insertError?.code === "23505") {
      const { data: existing, error } = await supabaseAdmin.from("contributions")
        .select("id, txid, gift_id, kind, guest_name, guest_email, guest_message, amount, status, provider, payment_method")
        .eq("idempotency_key", data.intentId).maybeSingle();
      if (error || !existing || existing.status !== "pending" ||
          existing.provider !== "mercadopago" || existing.payment_method !== "card_transparent" ||
          existing.gift_id !== giftId || existing.kind !== data.kind ||
          Number(existing.amount) !== amount || existing.guest_name !== data.guestName ||
          existing.guest_email !== data.guestEmail || existing.guest_message !== message) {
        throw new Error("Intenção de pagamento indisponível.");
      }
      // Card tokens are single-use; never resubmit a different token for an existing intent.
      throw new Error("Tentativa já registrada. Consulte a situação antes de pagar novamente.");
    }
    if (!contribution) throw new Error("Não foi possível registrar a contribuição.");
    const order = await createTransparentCardOrder({
      externalReference: contribution.txid, idempotencyKey: data.intentId,
      amount, payerEmail: data.guestEmail,
      cardToken: data.cardToken, paymentMethodId: data.paymentMethodId, installments: data.installments,
    });
    const { data: linked, error: linkError } = await supabaseAdmin.from("contributions")
      .update({ mp_order_id: order.orderId, mp_status: order.rawStatus })
      .eq("id", contribution.id).eq("status", "pending")
      .or(`mp_order_id.is.null,mp_order_id.eq.${order.orderId}`)
      .select("id").maybeSingle();
    if (linkError || !linked) throw new Error("Não foi possível vincular a ordem. Não faça outro pagamento antes de verificar a tentativa.");
    return { txid: contribution.txid, orderId: order.orderId, status: "pending" as const, amount };
  });
