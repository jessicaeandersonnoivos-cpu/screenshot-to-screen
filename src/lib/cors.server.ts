export const VERCEL_ORIGIN = "https://casamentoandersonjessica.vercel.app";
export function corsHeaders(request: Request): Headers {
  const headers = new Headers({ "Vary": "Origin", "Cache-Control": "no-store" });
  if (request.headers.get("origin") === VERCEL_ORIGIN) {
    headers.set("Access-Control-Allow-Origin", VERCEL_ORIGIN);
    headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Content-Type");
    headers.set("Access-Control-Expose-Headers", "Retry-After");
    headers.set("Access-Control-Max-Age", "600");
  }
  return headers;
}
export function allowedBrowserOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  return !origin || origin === VERCEL_ORIGIN || origin === new URL(request.url).origin;
}
