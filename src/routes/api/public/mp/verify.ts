import { createFileRoute } from "@tanstack/react-router";
import { paymentHttp } from "@/lib/payment-http.server";
export const Route = createFileRoute("/api/public/mp/verify")({
  server: { handlers: {
    OPTIONS: async ({ request }) => paymentHttp(request, "verifyMercadoPagoOrder"),
    POST: async ({ request }) => paymentHttp(request, "verifyMercadoPagoOrder"),
  } },
});
