/** Only same-site relative paths are accepted as post-login destinations (prevents open redirects). */
export function safeNext(n: string | string[] | undefined, fallback = "/atlas"): string {
  const v = Array.isArray(n) ? n[0] : n;
  if (!v || !v.startsWith("/") || v.startsWith("//") || v.includes("\\")) return fallback;
  return v;
}
