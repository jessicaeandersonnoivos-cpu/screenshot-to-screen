import { createServerFn } from "@tanstack/react-start";

import { paymentSchemas } from "./payment-schemas";

export const createTransparentCard = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => paymentSchemas.createTransparentCard.parse(data ?? {}))
  .handler(async ({ data }) => {
    const operations = await import("./payment-operations.server");
    const { checkLegacyPaymentLimit } = await import("./payment-legacy.server");
    checkLegacyPaymentLimit("createTransparentCard");
    try { return await operations.createTransparentCard(data); }
    catch { throw new Error("Não foi possível concluir. Verifique a mesma tentativa antes de pagar novamente."); }
  });
