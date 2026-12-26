import { createServerFn } from "@tanstack/react-start";

import { paymentSchemas } from "./payment-schemas";

export const getTransparentCheckoutConfig = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) => paymentSchemas.getTransparentCheckoutConfig.parse(data ?? {}))
  .handler(async ({ data }) => {
    const operations = await import("./payment-operations.server");
    const { checkLegacyPaymentLimit } = await import("./payment-legacy.server");
    checkLegacyPaymentLimit("getTransparentCheckoutConfig");
    try { return await operations.getTransparentCheckoutConfig(data); }
    catch { throw new Error("Não foi possível concluir. Verifique a mesma tentativa antes de pagar novamente."); }
  });
