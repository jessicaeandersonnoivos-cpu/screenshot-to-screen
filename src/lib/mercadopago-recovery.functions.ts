import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const recoverTransparentPayment = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => z.object({ intentId: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { syncMpOrderToContribution } = await import("./mercadopago.server");
    const { data: row, error } = await supabaseAdmin.from("contributions")
      .select("txid, amount, status, mp_order_id, payment_method")
      .eq("idempotency_key", data.intentId)
      .eq("provider", "mercadopago")
      .in("payment_method", ["pix_transparent", "card_transparent"])
      .maybeSingle();
    if (error) throw new Error("Consulta indisponível.");
    if (!row) return { found: false as const };
    const status = row.mp_order_id
      ? (await syncMpOrderToContribution(row.mp_order_id, true)).status
      : "pending" as const;
    return { found: true as const, txid: row.txid, amount: Number(row.amount), status };
  });
