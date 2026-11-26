"use client";
import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import {
  QUALITY_PROFILES, evaluateWindow, getQualitySnapshot, getServerQualitySnapshot, PROBE_INITIAL, reportAutoDowngrade,
  setQualitySetting, subscribeQuality, type ProbeState, type QualityProfile, type QualitySetting, type QualityTier,
} from "@/lib/performance-v2";

export type UseQuality = { setting: QualitySetting; tier: QualityTier; profile: QualityProfile; setSetting: (s: QualitySetting) => void };

/** The current visual-quality setting, tier and cost profile. SSR-safe: renders the default tier until hydrated. */
export function useQuality(): UseQuality {
  const snap = useSyncExternalStore(subscribeQuality, getQualitySnapshot, getServerQualitySnapshot);
  return { setting: snap.setting, tier: snap.tier, profile: QUALITY_PROFILES[snap.tier], setSetting: setQualitySetting };
}

/**
 * Shared "is this thing worth animating right now" signal: false while the element is scrolled out of view
 * or the tab is hidden. Cheap (one IntersectionObserver); starts true so SSR markup and first paint match.
 */
export function useActive(ref: React.RefObject<Element | null>): boolean {
  const state = useRef({ visible: true, tabVisible: true });
  const get = useCallback(() => state.current.visible && state.current.tabVisible, []);
  const subs = useRef(new Set<() => void>());
  const emit = () => subs.current.forEach((f) => f());
  useEffect(() => {
    const el = ref.current;
    state.current.tabVisible = !document.hidden;
    const onVis = () => { state.current.tabVisible = !document.hidden; emit(); };
    document.addEventListener("visibilitychange", onVis);
    let io: IntersectionObserver | undefined;
    if (el && "IntersectionObserver" in window) {
      io = new IntersectionObserver((es) => { state.current.visible = es[es.length - 1].isIntersecting; emit(); }, { rootMargin: "80px" });
      io.observe(el);
    }
    return () => { document.removeEventListener("visibilitychange", onVis); io?.disconnect(); };
  }, [ref]);
  return useSyncExternalStore((f) => { subs.current.add(f); return () => { subs.current.delete(f); }; }, get, () => true);
}

/**
 * AUTO-mode frame probe. Call the returned `kick()` right before something heavy (a reality shift, a camera
 * fly-to). It samples requestAnimationFrame for ~2 s and — only when the setting is AUTO — records a downgrade after
 * several consecutive slow windows. There is no always-on loop: when nothing kicks it, nothing runs.
 */
export function useAutoQualityProbe(): () => void {
  const running = useRef(false);
  const st = useRef<ProbeState>(PROBE_INITIAL);
  const raf = useRef(0);
  useEffect(() => () => { cancelAnimationFrame(raf.current); running.current = false; }, []);
  return useCallback(() => {
    if (running.current || typeof window === "undefined" || document.hidden) return;
    const snap = getQualitySnapshot();
    if (snap.setting !== "auto" || snap.tier === "low") return;
    running.current = true;
    const frames: number[] = []; let last = 0; const t0 = performance.now();
    const loop = (t: number) => {
      if (last) frames.push(t - last);
      last = t;
      if (t - t0 < 2200 && !document.hidden) { raf.current = requestAnimationFrame(loop); return; }
      running.current = false;
      const r = evaluateWindow(st.current, { frames, spanMs: t - t0 });
      st.current = r.state;
      if (r.downgrade) reportAutoDowngrade();
    };
    raf.current = requestAnimationFrame(loop);
  }, []);
}
