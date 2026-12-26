import { generateTxid } from "./pix";

import { ownedIntentKey } from "./payment-ownership.server";

import { paymentSchemas } from "./payment-schemas";

import type { z } from "zod";

export async function createMercadoPagoOrder(data: z.infer<typeof paymentSchemas.createMercadoPagoOrder>) {
    data = { ...data, intentId: ownedIntentKey(data.intentId, data.accessProof) };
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

    if (!Number.isFinite(amount) || amount < 1 || amount > 100000) throw new Error("Valor inválido.");
    const txid = generateTxid("MP");
    const idempotencyKey = data.intentId;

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
      console.error("Payment registration failed");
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
        .or(`mp_order_id.is.null,mp_order_id.eq.${mpResult.orderId}`)
        .select("id")
        .maybeSingle();

      if (linkErr || !linked) {
        throw new Error("Não foi possível vincular a ordem à contribuição. O checkout não foi disponibilizado.");
      }

      return {
        txid: inserted.txid,
        checkoutUrl: mpResult.checkoutUrl,
      };
    } catch (err) {
      // Keep the intention pending so an ambiguous network failure can be retried with the same key.
      throw err;
    }
}


export async function verifyMercadoPagoOrder(data: z.infer<typeof paymentSchemas.verifyMercadoPagoOrder>) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { syncMpOrderToContribution } = await import("./mercadopago.server");

    const { data: contribution } = await supabaseAdmin
      .from("contributions")
      .select("txid, status, mp_order_id, gift_title, amount, payment_method")
      .eq("txid", data.ref)
      .eq("idempotency_key", ownedIntentKey(data.intentId, data.accessProof))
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
}


export async function createTransparentPix(data: z.infer<typeof paymentSchemas.createTransparentPix>) {
    data = { ...data, intentId: ownedIntentKey(data.intentId, data.accessProof) };
    if (process.env["MERCADO_PAGO_TRANSPARENT_ENABLED"] !== "true" ||
        !process.env["MERCADO_PAGO_TRANSPARENT_ACCESS_TOKEN"]?.trim()) {
      throw new Error("Checkout Transparente ainda não disponível.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { createDynamicPixOrder } = await import("./mercadopago-pix.server");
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
        payment_method: "pix_transparent", idempotency_key: data.intentId,
      }).select("id, txid").single();
    let contribution = created;
    if (insertError?.code === "23505") {
      const { data: existing, error } = await supabaseAdmin.from("contributions")
        .select("id, txid, gift_id, kind, guest_name, guest_email, guest_message, amount, status, provider, payment_method")
        .eq("idempotency_key", data.intentId).maybeSingle();
      if (error || !existing || existing.status !== "pending" ||
          existing.provider !== "mercadopago" || existing.payment_method !== "pix_transparent" ||
          existing.gift_id !== giftId || existing.kind !== data.kind ||
          Number(existing.amount) !== amount || existing.guest_name !== data.guestName ||
          existing.guest_email !== data.guestEmail || existing.guest_message !== message) {
        throw new Error("Intenção de pagamento indisponível.");
      }
      contribution = { id: existing.id, txid: existing.txid };
    }
    if (!contribution) throw new Error("Não foi possível registrar a contribuição.");
    const order = await createDynamicPixOrder({
      externalReference: contribution.txid, idempotencyKey: data.intentId,
      amount, payerEmail: data.guestEmail,
    });
    const { data: linked, error: linkError } = await supabaseAdmin.from("contributions")
      .update({ mp_order_id: order.orderId, mp_status: order.rawStatus })
      .eq("id", contribution.id).eq("status", "pending")
      .or(`mp_order_id.is.null,mp_order_id.eq.${order.orderId}`)
      .select("id").maybeSingle();
    if (linkError || !linked) throw new Error("Não foi possível vincular o PIX. Repita a mesma solicitação.");
    return { txid: contribution.txid, qrCode: order.qrCode, amount };
}


export async function createTransparentCard(data: z.infer<typeof paymentSchemas.createTransparentCard>) {
    data = { ...data, intentId: ownedIntentKey(data.intentId, data.accessProof) };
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
    return { txid: contribution.txid, status: "pending" as const, amount };
}


export async function recoverTransparentPayment(data: z.infer<typeof paymentSchemas.recoverTransparentPayment>) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { syncMpOrderToContribution } = await import("./mercadopago.server");
    const { data: row, error } = await supabaseAdmin.from("contributions")
      .select("txid, amount, status, mp_order_id, payment_method")
      .eq("idempotency_key", ownedIntentKey(data.intentId, data.accessProof))
      .eq("provider", "mercadopago")
      .in("payment_method", ["pix_transparent", "card_transparent"])
      .maybeSingle();
    if (error) throw new Error("Consulta indisponível.");
    if (!row) return { found: false as const };
    const status = row.mp_order_id
      ? (await syncMpOrderToContribution(row.mp_order_id, true)).status
      : "pending" as const;
    return { found: true as const, txid: row.txid, amount: Number(row.amount), status };
}


export async function getTransparentCheckoutConfig(data: z.infer<typeof paymentSchemas.getTransparentCheckoutConfig>) {
    void data;
    const publicKey = process.env["MERCADO_PAGO_TRANSPARENT_PUBLIC_KEY"]?.trim();
    const enabled = process.env["MERCADO_PAGO_TRANSPARENT_ENABLED"] === "true" &&
      Boolean(publicKey && process.env["MERCADO_PAGO_TRANSPARENT_ACCESS_TOKEN"]?.trim() && process.env["MERCADO_PAGO_TRANSPARENT_WEBHOOK_SECRET"]?.trim());
    return { enabled, publicKey: enabled ? publicKey! : "" };
}

