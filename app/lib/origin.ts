/** True when a browser request comes from this site. Compares the Origin host with the
 * Host header the client used, so it works behind proxies (Railway, Vercel) and on 127.0.0.1. */
export function sameOrigin(request:Request) {
  const origin=request.headers.get("origin");
  if(!origin) return true;
  const host=request.headers.get("x-forwarded-host")||request.headers.get("host");
  try { return new URL(origin).host===host; } catch { return false; }
}
