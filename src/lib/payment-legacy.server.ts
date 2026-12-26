import { getRequest } from "@tanstack/react-start/server";
import { paymentRateLimit } from "./rate-limit.server";
export function checkLegacyPaymentLimit(operation: string): void {
  const request = getRequest();
  const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
  if (paymentRateLimit.take(`${operation}:${ip}`, operation.startsWith("create") ? 8 : 30)) throw new Error("Muitas solicitações. Aguarde antes de repetir.");
}
