import { createFileRoute } from "@tanstack/react-router";
import { paymentHttp } from "@/lib/payment-http.server";
export const Route = createFileRoute("/api/public/mp/transparent-config")({
  server: { handlers: {
    OPTIONS: async ({ request }) => paymentHttp(request, "getTransparentCheckoutConfig"),
    GET: async ({ request }) => paymentHttp(request, "getTransparentCheckoutConfig"),
  } },
});
