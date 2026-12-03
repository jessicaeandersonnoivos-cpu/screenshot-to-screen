import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const webhookBodySchema = z.object({
  type: z.string().optional(),
  topic: z.string().optional(),
  action: z.string().optional(),
  data: z
    .object({
      id: z.union([z.string(), z.number()]).optional(),
    })
    .optional(),
  id: z.union([z.string(), z.number()]).optional(),
});

export const Route = createFileRoute("/api/public/mercadopago-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const url = new URL(request.url);
          const rawBody = await request.text();
          let parsedBody: z.infer<typeof webhookBodySchema> = {};

          if (rawBody.trim()) {
            try {
              parsedBody = webhookBodySchema.parse(JSON.parse(rawBody));
            } catch {
              return new Response("Invalid payload", { status: 400 });
            }
          }

          const type = url.searchParams.get("type") ?? parsedBody.type ?? url.searchParams.get("topic") ?? parsedBody.topic ?? "";
          const dataIdRaw =
            url.searchParams.get("data.id") ??
            url.searchParams.get("id") ??
            (parsedBody.data?.id !== undefined ? String(parsedBody.data.id) : null) ??
            (parsedBody.id !== undefined ? String(parsedBody.id) : null);

          const { verifyWebhookSignature, syncMpOrderToContribution } = await import(
            "@/lib/mercadopago.server"
          );

          const isValidSig = verifyWebhookSignature({
            xSignature: request.headers.get("x-signature"),
            xRequestId: request.headers.get("x-request-id"),
            dataId: dataIdRaw,
          });

          if (!isValidSig) {
            return new Response("Invalid signature", { status: 401 });
          }

          // Only process order notifications; acknowledge other topics cleanly with 200
          const normalizedType = type.toLowerCase();
          if (!dataIdRaw || (!normalizedType.includes("order") && normalizedType !== "payment")) {
            return Response.json({ received: true, ignored: true });
          }

          const result = await syncMpOrderToContribution(dataIdRaw);
          return Response.json({ received: true, synced: result.synced, status: result.status });
        } catch (err) {
          console.error("Mercado Pago webhook error:", err);
          return new Response("Internal error", { status: 500 });
        }
      },
      GET: async () => {
        return Response.json({ ok: true, service: "mercadopago-orders-webhook" });
      },
    },
  },
});