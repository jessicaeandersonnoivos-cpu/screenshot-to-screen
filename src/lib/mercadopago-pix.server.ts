import { z } from "zod";

const pixResponse = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{4,64}$/),
  external_reference: z.string(),
  total_amount: z.coerce.number(),
  status: z.string(),
  transactions: z.object({ payments: z.array(z.object({
    payment_method: z.object({
      id: z.literal("pix"),
      type: z.literal("bank_transfer"),
      qr_code: z.string().min(1),
    }),
  })).length(1) }),
});

export async function createDynamicPixOrder(params: {
  externalReference: string;
  idempotencyKey: string;
  amount: number;
  payerEmail: string;
}) {
  const token = process.env["MERCADO_PAGO_TRANSPARENT_ACCESS_TOKEN"]?.trim();
  if (!token) throw new Error("Checkout Transparente ainda não configurado.");
  const amount = z.number().finite().min(1).max(100000).parse(params.amount);
  const formatted = amount.toFixed(2);
  const response = await fetch("https://api.mercadopago.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": z.string().uuid().parse(params.idempotencyKey),
    },
    body: JSON.stringify({
      type: "online",
      processing_mode: "automatic",
      external_reference: params.externalReference,
      total_amount: formatted,
      payer: { email: z.string().email().parse(params.payerEmail) },
      transactions: { payments: [{
        amount: formatted,
        payment_method: { id: "pix", type: "bank_transfer" },
        expiration_time: "PT30M",
      }] },
    }),
  });
  if (!response.ok) {
    throw new Error(`Não foi possível gerar o PIX (HTTP ${response.status}).`);
  }
  const order = pixResponse.parse(await response.json());
  if (order.external_reference !== params.externalReference ||
      Math.round(order.total_amount * 100) !== Math.round(amount * 100)) {
    throw new Error("Ordem PIX incompatível com a contribuição.");
  }
  return {
    orderId: order.id,
    rawStatus: order.status,
    qrCode: order.transactions.payments[0]!.payment_method.qr_code,
  };
}
