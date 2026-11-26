"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { usePortal } from "@/components/providers/PortalTransition";
import { useAudio } from "@/components/providers/Audio";
import { useUser } from "@/components/providers/Session";
import { usePrefersReducedMotion } from "@/components/fx/useReducedMotion";
import { PortalBackdrop } from "./PortalBackdrop";

const HOLD_MS = 1300;

export function EnterClient() {
  const { travel } = usePortal();
  const audio = useAudio();
  const user = useUser();
  const reduced = usePrefersReducedMotion();
  const [p, setP] = useState(0);
  const raf = useRef(0);
  const start = useRef<number | null>(null);
  const fired = useRef(false);

  const go = () => { if (fired.current) return; fired.current = true; travel("/atlas", { label: "Meridian" }); };
  const tick = (t: number) => {
    if (start.current === null) return;
    const k = Math.min(1, (t - start.current) / HOLD_MS);
    setP(k);
    if (k >= 1) go(); else raf.current = requestAnimationFrame(tick);
  };
  const press = () => { if (fired.current) return; start.current = performance.now(); raf.current = requestAnimationFrame(tick); };
  const release = () => { start.current = null; cancelAnimationFrame(raf.current); if (!fired.current) setP(0); };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  return (
    <main id="main" className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-6 text-center">
      <PortalBackdrop />
      <div className="relative">
        <div className="mono" style={{ color: "var(--color-gold)" }}>Threshold</div>
        <h1 className="display mt-2 text-[clamp(2.6rem,8vw,6rem)]">{user ? `Welcome back, ${user.displayName}.` : "Are you ready?"}</h1>
        <p className="dim mx-auto mt-3 max-w-md">{user ? "Your journal is waiting where you left it." : "You can explore as a guest. Create an account when you want your discoveries to be kept."}</p>

        <div className="mt-10 flex flex-col items-center gap-4">
          {!reduced ? (
            <button
              onPointerDown={press} onPointerUp={release} onPointerLeave={release} onPointerCancel={release}
              onKeyDown={(e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); press(); } }} onKeyUp={(e) => { if (e.key === " " || e.key === "Enter") release(); }}
              aria-label="Press and hold to enter Elsewhere" data-cursor="hover"
              className="relative grid h-40 w-40 touch-none select-none place-items-center rounded-full"
            >
              <svg aria-hidden viewBox="0 0 100 100" className="absolute inset-0"><circle cx="50" cy="50" r="46" fill="none" stroke="rgba(241,237,227,.2)" /><circle cx="50" cy="50" r="46" fill="none" stroke="#7fe7eb" strokeWidth="2" strokeDasharray={289} strokeDashoffset={289 - 289 * p} transform="rotate(-90 50 50)" /></svg>
              <span className="mono" style={{ opacity: 0.6 + p * 0.4 }}>{p > 0 ? "Hold…" : "Hold to enter"}</span>
            </button>
          ) : null}
          <button onClick={go} className="btn" data-cursor="hover">{reduced ? "Enter Elsewhere" : "Or simply enter"}</button>
        </div>

        <div className="mt-10 flex flex-col items-center gap-3">
          {audio.supported && (
            <div className="flex flex-col items-center gap-2">
              <button onClick={audio.toggle} aria-pressed={audio.enabled} className="mono inline-flex min-h-11 items-center gap-2 px-4 dim hover:text-ivory" data-cursor="hover">
                {audio.enabled ? <Volume2 size={16} aria-hidden /> : <VolumeX size={16} aria-hidden />}
                {audio.enabled ? "Immersive sound on. Mute" : audio.preference === "on" ? "Resume immersive sound" : "Enable immersive sound (optional)"}
              </button>
              {audio.enabled && (
                <label className="flex items-center gap-3"><span className="mono dim">Volume</span>
                  <input type="range" min={0.05} max={1} step={0.05} value={audio.volume} onChange={(e) => audio.setVolume(Number(e.target.value))} className="w-36" />
                </label>
              )}
            </div>
          )}
          {!user && <p className="mono dim"><Link href="/login?next=/atlas" className="underline">Sign in</Link> · <Link href="/register?next=/atlas" className="underline">Create account</Link></p>}
        </div>
      </div>
    </main>
  );
}
