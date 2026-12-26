import { createFileRoute } from "@tanstack/react-router";
import { paymentHttp } from "@/lib/payment-http.server";
export const Route = createFileRoute("/api/public/mp/transparent-pix")({
  server: { handlers: {
    OPTIONS: async ({ request }) => paymentHttp(request, "createTransparentPix"),
    POST: async ({ request }) => paymentHttp(request, "createTransparentPix"),
  } },
});
