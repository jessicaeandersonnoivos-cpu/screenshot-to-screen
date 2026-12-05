import { z } from "zod";

const responseSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{4,64}$/),
  external_reference: z.string(),
  total_amount: z.coerce.number(),
  status: z.string(),
  status_detail: z.string().optional(),
});

export async function createTransparentCardOrder(params: {
  externalReference: string;
  idempotencyKey: string;
  amount: number;
  payerEmail: string;
  cardToken: string;
  paymentMethodId: string;
  installments: number;
}) {
  if (process.env["MERCADO_PAGO_TRANSPARENT_ENABLED"] !== "true") {
    throw new Error("Checkout Transparente ainda não disponível.");
  }
  const accessToken = process.env["MERCADO_PAGO_TRANSPARENT_ACCESS_TOKEN"]?.trim();
  if (!accessToken) throw new Error("Credencial de pagamento indisponível.");
  const amount = z.number().finite().min(1).max(100000).parse(params.amount);
  const formatted = amount.toFixed(2);
  const body = {
    type: "online",
    processing_mode: "automatic",
    external_reference: z.string().regex(/^[A-Za-z0-9_-]{4,64}$/).parse(params.externalReference),
    total_amount: formatted,
    payer: { email: z.string().email().parse(params.payerEmail) },
    transactions: { payments: [{
      amount: formatted,
      payment_method: {
        id: z.string().regex(/^[a-z0-9_]{1,40}$/).parse(params.paymentMethodId),
        type: "credit_card",
        token: z.string().min(8).max(256).parse(params.cardToken),
        installments: z.number().int().min(1).max(12).parse(params.installments),
      },
    }] },
  };
  const response = await fetch("https://api.mercadopago.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "X-Idempotency-Key": z.string().uuid().parse(params.idempotencyKey),
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Não foi possível processar o cartão (HTTP ${response.status}). Verifique a situação da tentativa antes de repetir.`);
  const order = responseSchema.parse(await response.json());
  if (order.external_reference !== params.externalReference ||
      Math.round(order.total_amount * 100) !== Math.round(amount * 100)) {
    throw new Error("Ordem incompatível com a contribuição.");
  }
  // The caller must persist the order ID and reconcile it against the provider
  // before reporting payment confirmation. Never persist or log the card token.
  return { orderId: order.id, rawStatus: order.status, statusDetail: order.status_detail };
}
