/** Boot-time environment validation (pure; unit-tested). Throws one readable error listing every problem. */
export type EnvIssue = string;

const PLACEHOLDER = /REPLACE_WITH|CHANGE_?ME|your[-_ ]?secret|dev-only/i;

export function validateProductionEnv(env: Record<string, string | undefined>): EnvIssue[] {
  const issues: EnvIssue[] = [];
  const secret = env.SESSION_SECRET ?? "";
  if (secret.length < 32) issues.push("SESSION_SECRET must be set to a random value of at least 32 characters.");
  else if (PLACEHOLDER.test(secret)) issues.push("SESSION_SECRET still contains a placeholder value; generate a real secret (openssl rand -hex 32).");

  const strict = env.ELSEWHERE_STRICT_ENV === "1";
  const dbUrl = env.DATABASE_URL;
  if (!dbUrl) {
    if (strict) issues.push("DATABASE_URL must be set.");
  } else {
    try {
      const u = new URL(dbUrl);
      if (!/^postgres(ql)?:$/.test(u.protocol)) issues.push("DATABASE_URL must be a postgres:// or postgresql:// URL.");
      if (strict && (u.password === "elsewhere" || u.password === "")) {
        issues.push("DATABASE_URL uses the default/empty development password; set a strong POSTGRES_PASSWORD.");
      }
    } catch {
      issues.push("DATABASE_URL is not a valid URL (URL-encode special characters in the password).");
    }
  }
  const hops = env.TRUSTED_PROXY_HOPS;
  if (hops !== undefined && !/^[0-9]+$/.test(hops)) issues.push("TRUSTED_PROXY_HOPS must be a non-negative integer.");
  return issues;
}

export function assertProductionEnv(env: Record<string, string | undefined> = process.env): void {
  const issues = validateProductionEnv(env);
  if (issues.length) throw new Error(`Invalid environment configuration:\n - ${issues.join("\n - ")}`);
}
