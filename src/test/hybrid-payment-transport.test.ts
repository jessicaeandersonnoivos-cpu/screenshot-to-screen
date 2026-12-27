// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { createMercadoPagoOrder, verifyMercadoPagoOrder, getTransparentCheckoutConfig } from "@/lib/payment-api";
const storage = new Map<string, string>();
const input = { intentId: "00000000-0000-4000-a000-000000000001", kind: "gift" as const, customAmount: 1, guestName: "Convidado", guestEmail: "guest@example.com", clientOrigin: "https://casamentoandersonjessica.vercel.app" };
beforeEach(() => {
  storage.clear(); vi.stubGlobal("localStorage", { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value), removeItem: (key: string) => storage.delete(key) });
  vi.stubEnv("VITE_API_BASE_URL", "https://pixel-perfect-picture-match-112.lovable.app");
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ txid: "MPTEST", checkoutUrl: "https://www.mercadopago.com.br/checkout" })));
});
it("targets the real Cloud origin, never the Vercel origin, without cookies", async () => {
  await createMercadoPagoOrder({ data: input }); const [url, options] = vi.mocked(fetch).mock.calls[0]!;
  expect(url).toBe("https://pixel-perfect-picture-match-112.lovable.app/api/public/mp/orders"); expect(options?.credentials).toBe("omit");
  const body = JSON.parse(options?.body as string); expect(body.accessProof).toMatch(/^[a-f0-9]{64}$/); expect(String(url)).not.toContain(body.accessProof);
});
it("reuses proof and intent after a lost response, even if the UI generates another UUID", async () => {
  vi.mocked(fetch).mockRejectedValueOnce(new Error("timeout")); await expect(createMercadoPagoOrder({ data: input })).rejects.toThrow();
  await createMercadoPagoOrder({ data: { ...input, intentId: "00000000-0000-4000-a000-000000000002" } });
  const bodies = vi.mocked(fetch).mock.calls.map(([, options]) => JSON.parse(options?.body as string)); expect(bodies[1].intentId).toBe(bodies[0].intentId); expect(bodies[1].accessProof).toBe(bodies[0].accessProof);
});
it("does not silently initiate a different payment while one is unresolved", async () => { await createMercadoPagoOrder({ data: input }); await expect(createMercadoPagoOrder({ data: { ...input, customAmount: 2 } })).rejects.toThrow(); expect(fetch).toHaveBeenCalledTimes(1); });
it("restores ownership on checkout return and clears the active intention after confirmation", async () => {
  await createMercadoPagoOrder({ data: input }); vi.mocked(fetch).mockResolvedValueOnce(Response.json({ found: true, status: "confirmed" }));
  expect((await verifyMercadoPagoOrder({ data: { ref: "MPTEST" } })).status).toBe("confirmed");
  const body = JSON.parse(vi.mocked(fetch).mock.calls[1]![1]?.body as string); expect(body.intentId).toBe(input.intentId); expect(storage.has("wedding:payment:pro-intent:v1")).toBe(false);
});
it("does not query another guest from a reference-only URL", async () => { await expect(verifyMercadoPagoOrder({ data: { ref: "MPOTHER" } })).rejects.toThrow(); expect(fetch).not.toHaveBeenCalled(); });
it("rejects a frontend base URL pointing to Vercel", async () => { vi.stubEnv("VITE_API_BASE_URL", "https://casamentoandersonjessica.vercel.app"); await expect(getTransparentCheckoutConfig()).rejects.toThrow(); expect(fetch).not.toHaveBeenCalled(); });
