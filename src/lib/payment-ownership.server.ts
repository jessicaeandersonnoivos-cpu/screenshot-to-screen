import { createHash } from "node:crypto";

/** Separate 256-bit bearer proof, not the UUID, authorizes an intent.
 * Only the derived UUID is persisted. The raw proof never enters the DB or URLs.
 */
export function ownedIntentKey(intentId: string, accessProof: string): string {
  const hash = createHash("sha256").update(`wedding-payment:v1:${intentId}:${accessProof}`).digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-a${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
}
