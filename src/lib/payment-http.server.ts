import { ZodError } from "zod";
import { allowedBrowserOrigin, corsHeaders } from "./cors.server";
import { paymentRateLimit } from "./rate-limit.server";
import { paymentSchemas } from "./payment-schemas";
import * as operations from "./payment-operations.server";
export type PaymentOperation = keyof typeof paymentSchemas;

export async function paymentHttp(request: Request, operation: PaymentOperation): Promise<Response> {
  const headers = corsHeaders(request);
  const json = (body: unknown, status = 200) => Response.json(body, { status, headers });
  if (!allowedBrowserOrigin(request)) return json({ error: "Origem não permitida." }, 403);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  const method = operation === "getTransparentCheckoutConfig" ? "GET" : "POST";
  if (request.method !== method) return json({ error: "Método não permitido." }, 405);
  // Only Cloudflare's edge-provided IP is used. Arbitrary forwarded-for is not trusted.
  const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
  const retry = paymentRateLimit.take(`${operation}:${ip}`, method === "GET" ? 60 : operation.startsWith("create") ? 8 : 30);
  if (retry) { headers.set("Retry-After", String(retry)); return json({ error: "Muitas solicitações. Aguarde antes de repetir." }, 429); }
  try {
    let input: unknown = {};
    if (method === "POST") {
      if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return json({ error: "Envie JSON." }, 415);
      if (Number(request.headers.get("content-length")) > 8192) return json({ error: "Solicitação muito grande." }, 413);
      const reader = request.body?.getReader();
      if (!reader) return json({ error: "Solicitação inválida." }, 400);
      const chunks: Uint8Array[] = []; let length = 0;
      while (true) { const chunk = await reader.read(); if (chunk.done) break; length += chunk.value.byteLength; if (length > 8192) { await reader.cancel(); return json({ error: "Solicitação muito grande." }, 413); } chunks.push(chunk.value); }
      const bytes = new Uint8Array(length); let offset = 0; for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
      input = JSON.parse(new TextDecoder().decode(bytes));
    }
    // Dispatch preserves each operation's inferred input and output type.
    switch (operation) {
      case "createMercadoPagoOrder": return json(await operations.createMercadoPagoOrder(paymentSchemas.createMercadoPagoOrder.parse(input)));
      case "createTransparentPix": return json(await operations.createTransparentPix(paymentSchemas.createTransparentPix.parse(input)));
      case "createTransparentCard": return json(await operations.createTransparentCard(paymentSchemas.createTransparentCard.parse(input)));
      case "verifyMercadoPagoOrder": return json(await operations.verifyMercadoPagoOrder(paymentSchemas.verifyMercadoPagoOrder.parse(input)));
      case "recoverTransparentPayment": return json(await operations.recoverTransparentPayment(paymentSchemas.recoverTransparentPayment.parse(input)));
      case "getTransparentCheckoutConfig": return json(await operations.getTransparentCheckoutConfig({}));
    }
  } catch (error) {
    if (error instanceof ZodError || error instanceof SyntaxError) return json({ error: "Solicitação inválida." }, 400);
    console.error("Payment operation failed", { operation }); // No payload, proof, PII or provider body.
    return json({ error: "Não foi possível concluir. Verifique a mesma tentativa antes de pagar novamente." }, 503);
  }
}
