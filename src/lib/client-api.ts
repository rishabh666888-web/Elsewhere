export class ClientApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: Record<string, string>) {
    super(message);
  }
}

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: init.method ?? (init.body !== undefined ? "POST" : "GET"),
      headers: init.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      credentials: "same-origin",
    });
  } catch {
    throw new ClientApiError(0, "NETWORK", "Can't reach the server. Check your connection and try again.");
  }
  let json: { ok: boolean; data?: T; error?: { code: string; message: string; details?: Record<string, string> } } | null = null;
  try { json = await res.json(); } catch { /* non-JSON error page */ }
  if (!json || !json.ok) {
    throw new ClientApiError(res.status, json?.error?.code ?? "UNKNOWN", json?.error?.message ?? "Something went wrong.", json?.error?.details);
  }
  return json.data as T;
}
