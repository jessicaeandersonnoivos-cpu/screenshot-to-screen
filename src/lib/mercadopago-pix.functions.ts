import { createServerFn } from "@tanstack/react-start";

import { paymentSchemas } from "./payment-schemas";

export const createTransparentPix = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => paymentSchemas.createTransparentPix.parse(data ?? {}))
  .handler(async ({ data }) => {
    const operations = await import("./payment-operations.server");
    const { checkLegacyPaymentLimit } = await import("./payment-legacy.server");
    checkLegacyPaymentLimit("createTransparentPix");
    try { return await operations.createTransparentPix(data); }
    catch { throw new Error("Não foi possível concluir. Verifique a mesma tentativa antes de pagar novamente."); }
  });
