import { createServerFn } from "@tanstack/react-start";

export const getTransparentCheckoutConfig = createServerFn({ method: "GET" })
  .handler(async () => {
    const publicKey = process.env["MERCADO_PAGO_TRANSPARENT_PUBLIC_KEY"]?.trim();
    const enabled = process.env["MERCADO_PAGO_TRANSPARENT_ENABLED"] === "true" &&
      Boolean(publicKey && process.env["MERCADO_PAGO_TRANSPARENT_ACCESS_TOKEN"]?.trim() && process.env["MERCADO_PAGO_TRANSPARENT_WEBHOOK_SECRET"]?.trim());
    return { enabled, publicKey: enabled ? publicKey! : "" };
  });
