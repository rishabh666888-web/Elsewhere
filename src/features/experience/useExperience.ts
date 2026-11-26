"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ClientApiError } from "@/lib/client-api";
import type { ActionResponse, ExperienceSnapshot, PublicState } from "./types";

/** Guest progress lives only in memory (and a server-signed token) and is intentionally lost on reload. */
const guestTokens = new Map<string, string>();

export type ExperienceStatus = "loading" | "ready" | "error";

/**
 * Talks to the server-authoritative experience API. It never applies an outcome locally: state only changes
 * when the server confirms. On a network failure nothing changes and the error is surfaced.
 */
export function useExperience(worldSlug: string, locSlug: string, enabled: boolean) {
  const key = `${worldSlug}/${locSlug}`;
  const [state, setState] = useState<PublicState | null>(null);
  const [status, setStatus] = useState<ExperienceStatus>("loading");
  const [persistence, setPersistence] = useState<"account" | "guest">("guest");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);

  const load = useCallback(async () => {
    setStatus("loading"); setError(null);
    try {
      const t = guestTokens.get(key);
      const snap = await api<ExperienceSnapshot>(`/api/experiences/${worldSlug}/${locSlug}${t ? `?guestToken=${encodeURIComponent(t)}` : ""}`);
      if (snap.persistence === "guest" && snap.guestToken) guestTokens.set(key, snap.guestToken); else guestTokens.delete(key);
      setPersistence(snap.persistence); setState(snap.state); setStatus("ready");
    } catch (e) {
      setStatus("error"); setError(e instanceof ClientApiError ? e.message : "Couldn’t load this place.");
    }
  }, [key, worldSlug, locSlug]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- network sync on mount
  useEffect(() => { if (enabled) void load(); }, [enabled, load]);

  const act = useCallback(async (actionId: string, payload?: unknown): Promise<ActionResponse | null> => {
    if (inFlight.current) return null;
    inFlight.current = true; setBusy(true);
    try {
      const res = await api<Omit<ActionResponse, "event"> & { event?: string; eventDetail?: ActionResponse["event"] }>(`/api/experiences/${worldSlug}/${locSlug}/actions`, {
        body: { actionId, payload, guestToken: guestTokens.get(key) },
      });
      if (res.guestToken) guestTokens.set(key, res.guestToken);
      setState(res.state);
      return { ...res, event: res.eventDetail };
    } catch (e) {
      if (e instanceof ClientApiError && e.status === 409) void load(); // our view was stale; re-sync from the server
      throw e;
    } finally { inFlight.current = false; setBusy(false); }
  }, [key, worldSlug, locSlug, load]);

  return { state, status, persistence, busy, error, act, reload: load };
}
