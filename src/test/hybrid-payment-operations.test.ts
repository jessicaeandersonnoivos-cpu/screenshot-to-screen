// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ rows: [] as Record<string, any>[], gift: { id: "00000000-0000-4000-a000-000000000002", title: "Presente", suggested_amount: 50, is_active: true }, order: {} as Record<string, any>, calls: [] as Record<string, any>[] }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from(table: string) {
  let action = "read"; let payload: Record<string, any> = {}; const filters: ((row: Record<string, any>) => boolean)[] = [];
  const builder: any = {
    select() { return builder; }, insert(value: Record<string, any>) { action = "insert"; payload = value; return builder; }, update(value: Record<string, any>) { action = "update"; payload = value; return builder; },
    eq(key: string, value: unknown) { filters.push(row => row[key] === value); return builder; }, in(key: string, values: unknown[]) { filters.push(row => values.includes(row[key])); return builder; },
    filter(key: string, _op: string, value: unknown) { filters.push(row => (row[key] ?? null) === value); return builder; }, or() { return builder; },
    async single() { return execute(); }, async maybeSingle() { return execute(); },
  };
  function execute() {
    if (table === "gifts") return { data: { ...state.gift }, error: null };
    if (action === "insert") {
      if (state.rows.some(row => row['idempotency_key'] === payload['idempotency_key'])) return { data: null, error: { code: "23505" } };
      const row = { ...payload, id: "row1", mp_order_id: null, mp_status: null }; state.rows.push(row); return { data: { ...row }, error: null };
    }
    const row = state.rows.find(row => filters.every(filter => filter(row)));
    if (row && action === "update") Object.assign(row, payload);
    return { data: row ? { ...row } : null, error: null };
  }
  return builder;
} } }));
import * as operations from "@/lib/payment-operations.server";
import { syncMpOrderToContribution, resolveReturnOrigin, verifyWebhookSignature } from "@/lib/mercadopago.server";
import { createHmac } from "node:crypto";
const data = { intentId: "00000000-0000-4000-a000-000000000001", accessProof: "a".repeat(64), kind: "gift" as const, guestName: "Convidado", guestEmail: "guest@example.com", giftId: state.gift.id, customAmount: 1, clientOrigin: "https://casamentoandersonjessica.vercel.app" };
beforeEach(() => {
  state.rows = []; state.calls = []; state.order = {}; state.gift.is_active = true;
  vi.stubEnv("MERCADO_PAGO_ACCESS_TOKEN", "unit-test-only"); vi.stubEnv("MERCADO_PAGO_TRANSPARENT_ENABLED", "true"); vi.stubEnv("MERCADO_PAGO_TRANSPARENT_ACCESS_TOKEN", "unit-test-only"); vi.stubEnv("MERCADO_PAGO_WEBHOOK_SECRET", "unit-test-only");
  vi.stubGlobal("fetch", vi.fn(async (_url, init) => {
    if (init?.method === "POST") {
      const body = JSON.parse(init.body as string); state.calls.push({ ...body, key: new Headers(init.headers).get("X-Idempotency-Key") });
      return Response.json({ id: "ORDTEST123", status: "created", external_reference: body.external_reference, total_amount: body.total_amount, checkout_url: "https://www.mercadopago.com.br/checkout", transactions: { payments: [{ payment_method: { id: "pix", type: "bank_transfer", qr_code: "mock-pix-code" } }] } });
    }
    return Response.json(state.order);
  }));
});
describe("Payment financial and ownership rules (mock provider, no real charges)", () => {
  it("uses the stored gift price, not the submitted price", async () => { await operations.createMercadoPagoOrder(data); expect(state.rows[0]?.['amount']).toBe(50); expect(state.calls[0]?.['total_amount']).toBe("50.00"); });
  it("reuses the same gateway key and one row after a retry", async () => { await operations.createMercadoPagoOrder(data); await operations.createMercadoPagoOrder(data); expect(state.rows).toHaveLength(1); expect(state.calls[0]?.['key']).toBe(state.calls[1]?.['key']); });
  it("rejects changed data on an existing intention", async () => { await operations.createMercadoPagoOrder(data); await expect(operations.createMercadoPagoOrder({ ...data, guestEmail: "other@example.com" })).rejects.toThrow(); expect(state.calls).toHaveLength(1); });
  it("denies another guest's status and recovery with the wrong proof", async () => { const receipt = await operations.createMercadoPagoOrder(data); const other = { intentId: data.intentId, accessProof: "b".repeat(64) }; expect((await operations.verifyMercadoPagoOrder({ ...other, ref: receipt.txid })).found).toBe(false); expect((await operations.recoverTransparentPayment(other)).found).toBe(false); expect(state.rows[0]?.['status']).toBe("pending"); });
  it("creates PIX with the stored price and same idempotency key", async () => { const first = await operations.createTransparentPix(data); await operations.createTransparentPix(data); expect(first.qrCode).toBe("mock-pix-code"); expect(state.calls[0]?.['total_amount']).toBe("50.00"); expect(state.rows).toHaveLength(1); expect(state.calls[0]?.['key']).toBe(state.calls[1]?.['key']); });
  it("does not resubmit a single-use card token on a repeated intention", async () => { const card = { ...data, cardToken: "unit-test-card-token", paymentMethodId: "visa", installments: 1 }; await operations.createTransparentCard(card); await expect(operations.createTransparentCard(card)).rejects.toThrow(); expect(state.calls).toHaveLength(1); });
  it("leaves an ambiguous provider failure pending and retries the same key", async () => {
    const fetchMock = vi.mocked(fetch); fetchMock.mockRejectedValueOnce(new Error("timeout")); await expect(operations.createMercadoPagoOrder(data)).rejects.toThrow(); expect(state.rows[0]?.['status']).toBe("pending"); await operations.createMercadoPagoOrder(data); expect(state.rows).toHaveLength(1);
  });
  it.each([{ amount: "49.00", currency: "BRL" }, { amount: "50.00", currency: "USD" }])("does not confirm an inconsistent amount or currency", async ({ amount, currency }) => {
    const receipt = await operations.createMercadoPagoOrder(data); state.order = { id: "ORDTEST123", external_reference: receipt.txid, total_amount: "50.00", total_paid_amount: amount, currency, status: "processed", status_detail: "accredited", transactions: { payments: [{ status: "processed", paid_amount: amount }] } };
    expect((await syncMpOrderToContribution("ORDTEST123")).status).toBe("pending"); expect(state.rows[0]?.['status']).toBe("pending");
  });
  it("confirms cancelled to confirmed only from a financially valid provider order", async () => {
    const receipt = await operations.createMercadoPagoOrder(data); state.rows[0]!['status'] = "cancelled";
    state.order = { id: "ORDTEST123", external_reference: receipt.txid, total_amount: "50.00", total_paid_amount: "50.00", currency: "BRL", status: "processed", status_detail: "accredited", transactions: { payments: [{ status: "failed", paid_amount: "0.00" }, { status: "processed", paid_amount: "50.00" }] } };
    expect((await operations.verifyMercadoPagoOrder({ ref: receipt.txid, intentId: data.intentId, accessProof: data.accessProof })).status).toBe("confirmed"); expect(state.rows[0]?.['status']).toBe("confirmed");
    expect((await syncMpOrderToContribution("ORDTEST123")).status).toBe("confirmed"); expect(state.rows).toHaveLength(1);
  });
  it("syncs a transparent Pix webhook even without the integration flag and with net paid_amount", async () => {
    const receipt = await operations.createTransparentPix(data);
    state.order = { id: "ORDTEST123", external_reference: receipt.txid, total_amount: "50.00", total_paid_amount: "50.00", currency: "BRL", status: "processed", status_detail: "accredited", transactions: { payments: [{ status: "processed", amount: "50.00", paid_amount: "47.28" }] } };
    expect((await syncMpOrderToContribution("ORDTEST123", false)).status).toBe("confirmed");
    expect(state.rows[0]?.['status']).toBe("confirmed");
    expect(state.rows[0]?.['payment_method']).toBe("pix_transparent");
  });
  it("keeps HMAC verification: accepts a valid signature and rejects a forged one", () => {
    const v1 = createHmac("sha256", "unit-test-only").update("id:ordtest123;request-id:req1;ts:123;").digest("hex"); const params = { xSignature: `ts=123,v1=${v1}`, xRequestId: "req1", dataId: "ORDTEST123" };
    expect(verifyWebhookSignature(params)).toBe(true); expect(verifyWebhookSignature({ ...params, dataId: "OTHER" })).toBe(false);
  });
  it("accepts only the two exact HTTPS return origins", () => { expect(resolveReturnOrigin(data.clientOrigin)).toBe(data.clientOrigin); expect(resolveReturnOrigin("https://attacker.vercel.app")).toBe("https://pixel-perfect-picture-match-112.lovable.app"); expect(resolveReturnOrigin("https://casamentoandersonjessica.vercel.app:444")).toBe("https://pixel-perfect-picture-match-112.lovable.app"); });
});
