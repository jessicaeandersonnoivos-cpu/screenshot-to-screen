/**
 * PIX "BR Code" (EMV QR Code, static) payload builder, per the Banco Central do Brasil spec.
 * The generated string works both as a QR Code and as "PIX copia e cola".
 */

function field(id: string, value: string): string {
  const len = value.length.toString().padStart(2, "0");
  return `${id}${len}${value}`;
}

/** Removes accents and characters not allowed in BR Code text fields. */
export function sanitizePixText(text: string, maxLength: number): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 .\-]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

/** CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF), uppercase hex with 4 digits. */
export function crc16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function formatPixAmount(amount: number): string {
  return (Math.round(amount * 100) / 100).toFixed(2);
}

/** Identification code for a contribution: letters and digits only, as required by PIX. */
export function generateTxid(prefix = "JA"): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);
  let id = prefix;
  for (const b of bytes) id += alphabet[b % alphabet.length];
  return id;
}

export interface PixPayloadInput {
  key: string;
  receiverName: string;
  city: string;
  amount?: number;
  txid?: string;
  description?: string;
}

export function buildPixPayload({
  key,
  receiverName,
  city,
  amount,
  txid,
  description,
}: PixPayloadInput): string {
  const gui = field("00", "br.gov.bcb.pix");
  const keyField = field("01", key.trim());
  const desc = description ? sanitizePixText(description, 40) : "";
  const merchantAccount = field("26", gui + keyField + (desc ? field("02", desc) : ""));

  const cleanTxid = txid ? txid.replace(/[^A-Za-z0-9]/g, "").slice(0, 25) : "";

  let payload =
    field("00", "01") +
    merchantAccount +
    field("52", "0000") +
    field("53", "986") +
    (amount && amount > 0 ? field("54", formatPixAmount(amount)) : "") +
    field("58", "BR") +
    field("59", sanitizePixText(receiverName, 25) || "RECEBEDOR") +
    field("60", sanitizePixText(city, 15) || "BRASIL") +
    field("62", field("05", cleanTxid || "***"));

  payload += "6304";
  return payload + crc16(payload);
}
