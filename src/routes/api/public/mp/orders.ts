import { createFileRoute } from "@tanstack/react-router";
import { paymentHttp } from "@/lib/payment-http.server";
export const Route = createFileRoute("/api/public/mp/orders")({
  server: { handlers: {
    OPTIONS: async ({ request }) => paymentHttp(request, "createMercadoPagoOrder"),
    POST: async ({ request }) => paymentHttp(request, "createMercadoPagoOrder"),
  } },
});
