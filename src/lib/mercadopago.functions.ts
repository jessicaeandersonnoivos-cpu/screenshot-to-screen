import { createServerFn } from "@tanstack/react-start";

import { paymentSchemas } from "./payment-schemas";

export const createMercadoPagoOrder = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => paymentSchemas.createMercadoPagoOrder.parse(data ?? {}))
  .handler(async ({ data }) => {
    const operations = await import("./payment-operations.server");
    const { checkLegacyPaymentLimit } = await import("./payment-legacy.server");
    checkLegacyPaymentLimit("createMercadoPagoOrder");
    try { return await operations.createMercadoPagoOrder(data); }
    catch { throw new Error("Não foi possível concluir. Verifique a mesma tentativa antes de pagar novamente."); }
  });

export const verifyMercadoPagoOrder = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => paymentSchemas.verifyMercadoPagoOrder.parse(data ?? {}))
  .handler(async ({ data }) => {
    const operations = await import("./payment-operations.server");
    const { checkLegacyPaymentLimit } = await import("./payment-legacy.server");
    checkLegacyPaymentLimit("verifyMercadoPagoOrder");
    try { return await operations.verifyMercadoPagoOrder(data); }
    catch { throw new Error("Não foi possível concluir. Verifique a mesma tentativa antes de pagar novamente."); }
  });
