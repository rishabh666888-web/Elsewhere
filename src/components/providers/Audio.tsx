"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Soundscape } from "@/lib/soundscape";
import { useApp } from "@/lib/store";

/** What the visitor last chose. "on" never starts sound by itself: browsers need a fresh gesture, so the UI offers a one-tap resume. */
export type AudioPreference = "unset" | "on" | "off";

type Ctx = {
  enabled: boolean; volume: number; toggle: () => void; setVolume: (v: number) => void; supported: boolean;
  preference: AudioPreference;
  /** Start sound. Call from a click/key handler. Resolves false if the browser blocked it. */
  enable: () => Promise<boolean>;
  /** Fade out and remember the choice. */
  disable: () => void;
  /** 0…1 loudness of the real output (0 while silent). Cheap enough to poll in a rAF loop. */
  playCue: (frequency: number) => void;
  getLevel: () => number;
};
const AudioCtx = createContext<Ctx>({
  enabled: false, volume: 0.5, toggle: () => {}, setVolume: () => {}, supported: true,
  preference: "unset", enable: async () => false, disable: () => {}, playCue: () => {}, getLevel: () => 0,
});
export const useAudio = () => useContext(AudioCtx);

export const AUDIO_PREF_KEY = "elsewhere.audio.pref";
export const AUDIO_VOLUME_KEY = "elsewhere.volume";

/** Muted by default. The single Soundscape is created lazily from an explicit click and shared by every control on the site. */
export function AudioProvider({ children }: { children: React.ReactNode }) {
  const engine = useRef<Soundscape | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [volume, setVol] = useState(0.5);
  const [preference, setPreference] = useState<AudioPreference>("unset");
  const [supported, setSupported] = useState(true);
  const reality = useApp((s) => s.reality);

  // refs let the stable callbacks below read current values without re-subscribing
  const enabledRef = useRef(false);
  const volumeRef = useRef(0.5);
  const realityRef = useRef(reality);
  useEffect(() => { realityRef.current = reality; }, [reality]);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- mount-time sync of client-only state (storage / capability) */
    try {
      const v = Number(localStorage.getItem(AUDIO_VOLUME_KEY)); if (v > 0 && v <= 1) { setVol(v); volumeRef.current = v; }
      const p = localStorage.getItem(AUDIO_PREF_KEY); if (p === "on" || p === "off") setPreference(p);
    } catch { /* storage unavailable: defaults apply */ }
    setSupported(typeof window.AudioContext !== "undefined" || typeof (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext !== "undefined");
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const remember = useCallback((p: AudioPreference) => {
    setPreference(p);
    try { localStorage.setItem(AUDIO_PREF_KEY, p); } catch { /* ignore */ }
  }, []);

  useEffect(() => { if (enabled) engine.current?.apply(reality); }, [reality, enabled]);

  const enable = useCallback(async () => {
    const eng = (engine.current ??= new Soundscape());
    // NOTE: eng.start() runs its resume() synchronously, i.e. still inside the caller's user gesture.
    const ok = await eng.start(realityRef.current, volumeRef.current);
    enabledRef.current = ok; setEnabled(ok);
    if (ok) remember("on");
    return ok;
  }, [remember]);

  const disable = useCallback(() => {
    void engine.current?.stop();
    enabledRef.current = false; setEnabled(false);
    remember("off");
  }, [remember]);

  const toggle = useCallback(() => { if (enabledRef.current) disable(); else void enable(); }, [enable, disable]);

  const setVolume = useCallback((v: number) => {
    setVol(v); volumeRef.current = v; engine.current?.setVolume(v);
    try { localStorage.setItem(AUDIO_VOLUME_KEY, String(v)); } catch { /* ignore */ }
  }, []);

  const playCue = useCallback((frequency: number) => engine.current?.playCue(frequency), []);
  const getLevel = useCallback(() => engine.current?.getLevel() ?? 0, []);

  // a hidden tab goes silent (and the context is suspended); it comes back when the tab does, no new gesture needed
  useEffect(() => {
    const onVis = () => {
      const eng = engine.current;
      if (!eng || !enabledRef.current) return;
      if (document.hidden) void eng.stop();
      else void eng.start(realityRef.current, volumeRef.current).then((ok) => { if (!ok) { enabledRef.current = false; setEnabled(false); } });
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(() => () => { engine.current?.dispose(); engine.current = null; }, []);

  const value = useMemo(
    () => ({ enabled, volume, toggle, setVolume, supported, preference, enable, disable, playCue, getLevel }),
    [enabled, volume, toggle, setVolume, supported, preference, enable, disable, playCue, getLevel],
  );
  return <AudioCtx.Provider value={value}>{children}</AudioCtx.Provider>;
}
