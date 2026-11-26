import { forbidden } from "./errors";

/**
 * Same-origin guard for mutating requests. Pure (no server-only imports) so it can be unit-tested.
 * - No Origin header: non-browser client (cookies are SameSite=Lax anyway) -> allowed.
 * - Origin that is not a parseable URL (e.g. the literal string "null" sent by sandboxed iframes / file:// pages)
 *   -> 403, never a 500.
 */
export function assertSameOrigin(headers: Pick<Headers, "get">): void {
  const origin = headers.get("origin");
  if (!origin) return;
  const host = headers.get("x-forwarded-host") ?? headers.get("host");
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw forbidden("Cross-origin request blocked.");
  }
  if (originHost !== host) throw forbidden("Cross-origin request blocked.");
}
