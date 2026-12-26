// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
const operations = vi.hoisted(() => ({
  createMercadoPagoOrder: vi.fn(), verifyMercadoPagoOrder: vi.fn(), createTransparentPix: vi.fn(),
  createTransparentCard: vi.fn(), recoverTransparentPayment: vi.fn(), getTransparentCheckoutConfig: vi.fn(),
}));
vi.mock("@/lib/payment-operations.server", () => operations);
import { paymentHttp } from "@/lib/payment-http.server";
import { VERCEL_ORIGIN } from "@/lib/cors.server";
import { LocalRateLimit } from "@/lib/rate-limit.server";
import { ownedIntentKey } from "@/lib/payment-ownership.server";
import { paymentSchemas } from "@/lib/payment-schemas";
const data = { intentId: "00000000-0000-4000-a000-000000000001", accessProof: "a".repeat(64), kind: "gift", guestName: "Convidado", guestEmail: "guest@example.com", customAmount: 1 };
let sequence = 0;
function request(body: unknown, origin = VERCEL_ORIGIN, method = "POST") {
  return new Request("https://pixel-perfect-picture-match-112.lovable.app/api/public/mp/orders", { method, headers: { Origin: origin, "Content-Type": "application/json", "cf-connecting-ip": `test-${++sequence}` }, ...(method === "POST" ? { body: JSON.stringify(body) } : {}) });
}
beforeEach(() => vi.clearAllMocks());
describe("Hybrid HTTP security", () => {
  it("preflights only the exact Vercel domain", async () => {
    const response = await paymentHttp(request({}, VERCEL_ORIGIN, "OPTIONS"), "createMercadoPagoOrder");
    expect(response.status).toBe(204); expect(response.headers.get("access-control-allow-origin")).toBe(VERCEL_ORIGIN);
    expect(response.headers.get("access-control-allow-headers")).toBe("Content-Type");
  });
  it("rejects another origin without invoking payment logic", async () => {
    const response = await paymentHttp(request(data, "https://attacker.vercel.app"), "createMercadoPagoOrder");
    expect(response.status).toBe(403); expect(response.headers.has("access-control-allow-origin")).toBe(false); expect(operations.createMercadoPagoOrder).not.toHaveBeenCalled();
  });
  it.each([{}, { ...data, accessProof: undefined }, { ...data, intentId: "invalid" }, { ...data, status: "confirmed" }, { ...data, customAmount: -1 }, { ...data, guestEmail: "invalid" }])("rejects invalid input before any write", async body => {
    expect((await paymentHttp(request(body), "createMercadoPagoOrder")).status).toBe(400); expect(operations.createMercadoPagoOrder).not.toHaveBeenCalled();
  });
  it("rejects an oversized streaming body", async () => { expect((await paymentHttp(request({ text: "a".repeat(9000) }), "createMercadoPagoOrder")).status).toBe(413); });
  it("sanitizes failures and includes CORS on errors", async () => {
    operations.createMercadoPagoOrder.mockRejectedValue(new Error("private provider token/email"));
    const response = await paymentHttp(request(data), "createMercadoPagoOrder");
    expect(response.status).toBe(503); expect(await response.text()).not.toContain("private"); expect(response.headers.get("access-control-allow-origin")).toBe(VERCEL_ORIGIN);
  });
  it("does not authorize a status query from UUID and reference alone", async () => {
    expect((await paymentHttp(request({ ref: "MPOTHER", intentId: data.intentId }), "verifyMercadoPagoOrder")).status).toBe(400); expect(operations.verifyMercadoPagoOrder).not.toHaveBeenCalled();
  });
  it("uses a separate proof to bind the persisted key", () => {
    const key = ownedIntentKey(data.intentId, data.accessProof);
    expect(key).toBe(ownedIntentKey(data.intentId, data.accessProof)); expect(key).not.toBe(data.intentId); expect(key).not.toBe(ownedIntentKey(data.intentId, "b".repeat(64)));
  });
  it("rejects unknown card fields and invalid installments", () => {
    expect(paymentSchemas.createTransparentCard.safeParse({ ...data, cardToken: "token12345", paymentMethodId: "visa", installments: 13 }).success).toBe(false);
  });
  it("limits requests with a bounded local window, then resets", () => {
    const limit = new LocalRateLimit(); expect(limit.take("ip", 2, 1000)).toBe(0); expect(limit.take("ip", 2, 1001)).toBe(0); expect(limit.take("ip", 2, 1002)).toBe(60); expect(limit.take("ip", 2, 61000)).toBe(0);
  });
  it("returns 429 and Retry-After on a burst", async () => {
    operations.createMercadoPagoOrder.mockResolvedValue({ txid: "MPTEST", checkoutUrl: "https://example.com" });
    let response: Response | undefined;
    for (let i = 0; i < 9; i++) { const req = request(data); req.headers.set("cf-connecting-ip", "burst-test"); response = await paymentHttp(req, "createMercadoPagoOrder"); }
    expect(response?.status).toBe(429); expect(response?.headers.get("retry-after")).toBeTruthy(); expect(operations.createMercadoPagoOrder).toHaveBeenCalledTimes(8);
  });
});
