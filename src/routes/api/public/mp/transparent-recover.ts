import { createFileRoute } from "@tanstack/react-router";
import { paymentHttp } from "@/lib/payment-http.server";
export const Route = createFileRoute("/api/public/mp/transparent-recover")({
  server: { handlers: {
    OPTIONS: async ({ request }) => paymentHttp(request, "recoverTransparentPayment"),
    POST: async ({ request }) => paymentHttp(request, "recoverTransparentPayment"),
  } },
});
