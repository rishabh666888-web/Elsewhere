import { tooMany } from "./errors";

const buckets = new Map<string, { count: number; reset: number }>();

/** Small in-process fixed-window limiter (fine for a single node; swap for Redis if you scale out). */
export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return;
  }
  b.count++;
  if (b.count > limit) throw tooMany("Too many attempts. Please wait a minute and try again.");
  if (buckets.size > 5000) for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
}

/**
 * Picks the client address from X-Forwarded-For.
 * The LEFT-most entry is attacker-controlled (any client can send its own header), so it must not key a rate limit.
 * Each trusted proxy appends the address it saw, so with N trusted proxies the real client is the Nth entry from the
 * RIGHT. TRUSTED_PROXY_HOPS (default 1 = a single reverse proxy / load balancer in front of the app) sets N.
 */
export function ipFromForwardedFor(header: string | null, hops = 1): string {
  if (!header) return "local";
  const parts = header.split(",").map((p) => p.trim()).filter(Boolean);
  if (!parts.length) return "local";
  const n = Math.max(1, Math.floor(hops) || 1);
  return parts[Math.max(0, parts.length - n)].slice(0, 64);
}

export function clientIp(req: Request): string {
  return ipFromForwardedFor(req.headers.get("x-forwarded-for"), Number(process.env.TRUSTED_PROXY_HOPS ?? 1));
}
