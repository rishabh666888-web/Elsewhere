"use client";
import { useEffect, useRef, useState } from "react";
import { REALITIES, REALITY_META, worldVars, type Reality } from "@/lib/realities";
import { usePrefersReducedMotion } from "@/components/fx/useReducedMotion";
import { Aperture } from "./Aperture";
import { AudioGate } from "./AudioGate";
import { EnterButton } from "./EnterButton";
import { RealityDial } from "./RealityDial";
import { usePointerVars, useScrollProgress } from "./fx";
import s from "./landing.module.css";

const LINES = ["THERE ARE WORLDS", "YOU WERE NEVER", "MEANT TO FIND."];
const FIRST_INDEX = [0, 3, 6]; // running word index per line, for the staggered entrance
const SEEN = "elsewhere.intro.seen";

/** Beat 1, Arrival. The entrance is CSS-only (so nothing is hidden before JS and no timers gate the page); any input or the Skip button finishes it at once. */
export function HeroSection({ reality, onReality }: { reality: Reality; onReality: (r: Reality) => void }) {
  const reduced = usePrefersReducedMotion();
  const root = useRef<HTMLElement>(null);
  const [entering, setEntering] = useState(false);
  const pal = REALITY_META[reality].palette;
  usePointerVars(root, !reduced);
  useScrollProgress(root, "leave", !reduced);

  const skip = () => root.current?.classList.add(s.skipIntro);
  useEffect(() => {
    const el = root.current; if (!el) return;
    let seen = false;
    try { seen = !!sessionStorage.getItem(SEEN); sessionStorage.setItem(SEEN, "1"); } catch { /* storage blocked: play the intro */ }
    if (seen) { el.classList.add(s.skipIntro); return; }
    const finish = () => el.classList.add(s.skipIntro);
    const evs = ["pointerdown", "keydown", "wheel"] as const;
    evs.forEach((e) => window.addEventListener(e, finish, { once: true, passive: true }));
    return () => evs.forEach((e) => window.removeEventListener(e, finish));
  }, []);
  useEffect(() => { if (!entering) return; const t = setTimeout(() => setEntering(false), 2500); return () => clearTimeout(t); }, [entering]);

  return (
    <header ref={root} className={s.hero} data-reality={reality} data-entering={entering} style={worldVars(pal)}>
      <div aria-hidden className={s.heroSky}>{REALITIES.map((r) => <i key={r} data-r={r} data-on={r === reality} />)}</div>
      <div aria-hidden className={s.stars} />
      <div className={s.heroStage}><Aperture reality={reality} /></div>

      <div className={s.heroCopy}>
        <h1 className={s.h1} aria-label="THERE ARE WORLDS YOU WERE NEVER MEANT TO FIND.">
          {LINES.map((line, li) => (
            <span key={li} aria-hidden className={s.hLine}>
              {line.split(" ").map((w, wi) => <span key={wi} className={s.hMask}><span className={s.hWord} style={{ "--i": FIRST_INDEX[li] + wi } as React.CSSProperties}>{w}</span></span>)}
            </span>
          ))}
        </h1>
        <p className={s.lede}>An atlas of one city across three impossible realities. Look through the aperture, then step through.</p>
        <div className={s.dialSlot}><RealityDial value={reality} onChange={onReality} /></div>
        <div className={s.ctas}>
          <EnterButton href="/enter" tint={pal.accent} label={`Entering ${REALITY_META[reality].name}`} onEnter={() => setEntering(true)}>Enter Elsewhere</EnterButton>
          <EnterButton href="/atlas" ghost onEnter={() => setEntering(true)}>Explore the Atlas</EnterButton>
        </div>
        <AudioGate reality={reality} />
      </div>

      <button type="button" className={s.skipBtn} onClick={skip}>Skip intro</button>
      <div aria-hidden className={s.cue}><span>Move across the lens</span><i /></div>
    </header>
  );
}
