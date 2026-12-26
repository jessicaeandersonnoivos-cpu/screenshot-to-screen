import type { z } from "zod";
import type { paymentSchemas } from "./payment-schemas";
import type * as operations from "./payment-operations.server";

type Name = keyof typeof paymentSchemas;
type Input<N extends Name> = Omit<z.infer<(typeof paymentSchemas)[N]>, "accessProof">;
type Output<N extends Name> = Awaited<ReturnType<(typeof operations)[N]>>;
const paths: Record<Name, string> = {
  createMercadoPagoOrder: "orders", verifyMercadoPagoOrder: "verify",
  createTransparentPix: "transparent-pix", createTransparentCard: "transparent-card",
  recoverTransparentPayment: "transparent-recover", getTransparentCheckoutConfig: "transparent-config",
};
function proof(): string {
  const key = "wedding:payment:access-proof:v1";
  const saved = localStorage.getItem(key);
  if (saved && /^[a-f0-9]{64}$/.test(saved)) return saved;
  const value = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, "0")).join("");
  localStorage.setItem(key, value);
  return value;
}
/** Browser-only transport, invoked from effects/events. No automatic POST retry. */
async function call<N extends Name>(name: N, data: Input<N>): Promise<Output<N>> {
  const base = import.meta.env["VITE_API_BASE_URL"]?.replace(/\/+$/, "") ?? "";
  if (base && base !== "https://pixel-perfect-picture-match-112.lovable.app") throw new Error("Endereço do serviço de pagamentos inválido.");
  const config = name === "getTransparentCheckoutConfig";
  const body: Record<string, unknown> = { ...data };
  if (!config) {
    body["accessProof"] = proof();
    if (name === "createMercadoPagoOrder") {
      // Keep an unresolved intention across reloads; never silently replace it.
      const key = "wedding:payment:pro-intent:v1";
      const fingerprint = JSON.stringify(Object.fromEntries(Object.entries(body).filter(([k]) => k !== "intentId" && k !== "accessProof")));
      const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(fingerprint))), b => b.toString(16).padStart(2, "0")).join("");
      const saved = localStorage.getItem(key);
      if (saved) {
        const previous = JSON.parse(saved) as { hash: string; intentId: string };
        if (previous.hash !== hash) throw new Error("Existe uma tentativa anterior. Confira seu pagamento antes de iniciar outro.");
        body["intentId"] = previous.intentId;
      } else localStorage.setItem(key, JSON.stringify({ hash, intentId: body["intentId"] }));
    }
    if (name === "verifyMercadoPagoOrder" && !body["intentId"]) {
      const saved = localStorage.getItem(`wedding:payment:ref:${String(body["ref"])}`) ?? localStorage.getItem("wedding:payment:pro-intent:v1");
      if (!saved) throw new Error("Esta consulta exige o navegador que iniciou o pagamento.");
      body["intentId"] = (JSON.parse(saved) as { intentId: string }).intentId;
    }
  }
  const response = await fetch(`${base}/api/public/mp/${paths[name]}`, {
    method: config ? "GET" : "POST", credentials: "omit", cache: "no-store",
    ...(config ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(response.status === 429 ? "Muitas solicitações. Aguarde antes de repetir." : "Não foi possível concluir. Verifique a mesma tentativa antes de pagar novamente.");
  const result = await response.json() as Output<N>;
  const receipt = result as { txid?: string; status?: string; found?: boolean };
  if (receipt.txid && body["intentId"]) localStorage.setItem(`wedding:payment:ref:${receipt.txid}`, JSON.stringify({ intentId: body["intentId"] }));
  if (name === "verifyMercadoPagoOrder" && receipt.found && receipt.status !== "pending") localStorage.removeItem("wedding:payment:pro-intent:v1");
  return result;
}
export const createMercadoPagoOrder = ({ data }: { data: Input<"createMercadoPagoOrder"> }) => call("createMercadoPagoOrder", data);
export const getTransparentCheckoutConfig = () => call("getTransparentCheckoutConfig", {});
export const createTransparentPix = ({ data }: { data: Input<"createTransparentPix"> }) => call("createTransparentPix", data);
export const createTransparentCard = ({ data }: { data: Input<"createTransparentCard"> }) => call("createTransparentCard", data);
export const recoverTransparentPayment = ({ data }: { data: Input<"recoverTransparentPayment"> }) => call("recoverTransparentPayment", data);
export const verifyMercadoPagoOrder = ({ data }: { data: Omit<Input<"verifyMercadoPagoOrder">, "intentId"> & { intentId?: string } }) => call("verifyMercadoPagoOrder", data as Input<"verifyMercadoPagoOrder">);
