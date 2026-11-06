import { describe, expect, it } from "vitest";

import { buildPixPayload, crc16, formatPixAmount, generateTxid } from "@/lib/pix";

const COUPLE_KEY = "97fbf44f-3c7b-48d1-9679-19ef64207aa1";

describe("PIX payload", () => {
  it("uses the standard CRC-16/CCITT-FALSE checksum", () => {
    expect(crc16("123456789")).toBe("29B1");
  });

  it("embeds the couple's PIX key", () => {
    const payload = buildPixPayload({ key: COUPLE_KEY, receiverName: "Jéssica e Anderson", city: "Valença" });
    expect(payload).toContain(`0136${COUPLE_KEY}`);
    expect(payload).toContain("0014br.gov.bcb.pix");
  });

  it("includes the chosen amount with two decimals", () => {
    const payload = buildPixPayload({ key: COUPLE_KEY, receiverName: "J", city: "V", amount: 150 });
    expect(payload).toContain("5406150.00");
    expect(formatPixAmount(99.999)).toBe("100.00");
  });

  it("includes the contribution identification as txid", () => {
    const payload = buildPixPayload({ key: COUPLE_KEY, receiverName: "J", city: "V", txid: "JAABC123" });
    expect(payload).toContain("62120508JAABC123");
  });

  it("ends with a valid checksum of the rest of the payload", () => {
    const payload = buildPixPayload({ key: COUPLE_KEY, receiverName: "Jéssica e Anderson", city: "Valença", amount: 250, txid: "JA12345" });
    const body = payload.slice(0, -4);
    expect(body.endsWith("6304")).toBe(true);
    expect(payload.slice(-4)).toBe(crc16(body));
  });

  it("removes accents from the receiver name", () => {
    const payload = buildPixPayload({ key: COUPLE_KEY, receiverName: "Jéssica e Anderson", city: "Valença" });
    expect(payload).toContain("5918Jessica e Anderson");
    expect(payload).toContain("6007Valenca");
  });

  it("generates PIX-safe identification codes", () => {
    const id = generateTxid();
    expect(id).toMatch(/^JA[A-Z0-9]{10}$/);
  });
});
