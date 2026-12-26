import { createFileRoute } from "@tanstack/react-router";
import { paymentHttp } from "@/lib/payment-http.server";
export const Route = createFileRoute("/api/public/mp/transparent-card")({
  server: { handlers: {
    OPTIONS: async ({ request }) => paymentHttp(request, "createTransparentCard"),
    POST: async ({ request }) => paymentHttp(request, "createTransparentCard"),
  } },
});
