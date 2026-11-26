import { describe, expect, it } from "vitest";
import { assertSameOrigin } from "@/lib/origin";
import { ipFromForwardedFor } from "@/lib/rate-limit";
import { validateProductionEnv } from "@/lib/env";
import { ApiError } from "@/lib/errors";

const h = (o: Record<string, string>) => new Headers(o);

describe("same-origin guard", () => {
  it("allows requests without an Origin header (non-browser clients)", () => {
    expect(() => assertSameOrigin(h({ host: "elsewhere.test" }))).not.toThrow();
  });
  it("allows a matching origin", () => {
    expect(() => assertSameOrigin(h({ origin: "https://elsewhere.test", host: "elsewhere.test" }))).not.toThrow();
  });
  it("honours x-forwarded-host behind a proxy", () => {
    expect(() => assertSameOrigin(h({ origin: "https://public.test", host: "internal:3000", "x-forwarded-host": "public.test" }))).not.toThrow();
  });
  it("rejects a foreign origin with 403", () => {
    try { assertSameOrigin(h({ origin: "https://evil.test", host: "elsewhere.test" })); throw new Error("should have thrown"); }
    catch (e) { expect(e).toBeInstanceOf(ApiError); expect((e as ApiError).status).toBe(403); }
  });
  it.each(["null", "not a url", "://", ""].filter(Boolean))("rejects the unparseable origin %j with 403, not a crash", (origin) => {
    try { assertSameOrigin(h({ origin, host: "elsewhere.test" })); throw new Error("should have thrown"); }
    catch (e) { expect(e).toBeInstanceOf(ApiError); expect((e as ApiError).status).toBe(403); }
  });
});

describe("client IP from X-Forwarded-For", () => {
  it("falls back to a shared bucket without the header", () => expect(ipFromForwardedFor(null)).toBe("local"));
  it("ignores a client-forged left-most entry when one trusted proxy appends the real address", () => {
    expect(ipFromForwardedFor("1.2.3.4, 203.0.113.9", 1)).toBe("203.0.113.9");
  });
  it("supports multiple trusted hops", () => {
    expect(ipFromForwardedFor("forged, 203.0.113.9, 10.0.0.2", 2)).toBe("203.0.113.9");
  });
  it("never indexes out of range", () => {
    expect(ipFromForwardedFor("203.0.113.9", 5)).toBe("203.0.113.9");
    expect(ipFromForwardedFor(" , ", 1)).toBe("local");
  });
  it("bounds the key length", () => expect(ipFromForwardedFor("x".repeat(500), 1).length).toBeLessThanOrEqual(64));
});

describe("production environment validation", () => {
  const good = { SESSION_SECRET: "a".repeat(64), DATABASE_URL: "postgresql://u:s3cretHex@db:5432/elsewhere", ELSEWHERE_STRICT_ENV: "1" };
  it("accepts a complete configuration", () => expect(validateProductionEnv(good)).toEqual([]));
  it("rejects a missing or short SESSION_SECRET", () => {
    expect(validateProductionEnv({ ...good, SESSION_SECRET: undefined })).toHaveLength(1);
    expect(validateProductionEnv({ ...good, SESSION_SECRET: "short" })).toHaveLength(1);
  });
  it("rejects the placeholder secret copied from the example file", () => {
    expect(validateProductionEnv({ ...good, SESSION_SECRET: "REPLACE_WITH_RANDOM_64_CHAR_HEX_SECRET" }).join()).toMatch(/placeholder/);
  });
  it("in strict mode requires DATABASE_URL and refuses the default dev password", () => {
    expect(validateProductionEnv({ ...good, DATABASE_URL: undefined }).join()).toMatch(/DATABASE_URL must be set/);
    expect(validateProductionEnv({ ...good, DATABASE_URL: "postgresql://elsewhere:elsewhere@db:5432/elsewhere" }).join()).toMatch(/development password/);
  });
  it("is lenient about DATABASE_URL outside strict mode (local `next start`)", () => {
    expect(validateProductionEnv({ SESSION_SECRET: "b".repeat(40) })).toEqual([]);
  });
  it("rejects malformed URLs and proxy-hop values", () => {
    expect(validateProductionEnv({ ...good, DATABASE_URL: "nonsense" }).join()).toMatch(/not a valid URL/);
    expect(validateProductionEnv({ ...good, DATABASE_URL: "mysql://u:p@h/db" }).join()).toMatch(/postgres/);
    expect(validateProductionEnv({ ...good, TRUSTED_PROXY_HOPS: "-1" }).join()).toMatch(/TRUSTED_PROXY_HOPS/);
  });
});
