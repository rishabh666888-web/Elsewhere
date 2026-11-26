"use client";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useQuality } from "@/components/performance-v2/useQuality";
import { usePrefersReducedMotion } from "./useReducedMotion";

gsap.registerPlugin(ScrollTrigger);

type Props = {
  lines: string[]; as?: "h1" | "h2" | "h3" | "p"; className?: string; lineClassName?: string;
  delay?: number; trigger?: "load" | "scroll"; italicLines?: number[]; hold?: boolean;
};

/** Staggered word reveal. Text is always present in the DOM (and in aria-label); motion is skipped when reduced. */
export function CinematicHeading({ lines, as = "h2", className = "", lineClassName = "", delay = 0, trigger = "load", italicLines = [], hold = false }: Props) {
  const root = useRef<HTMLElement>(null);
  const reduced = usePrefersReducedMotion();
  const { tier } = useQuality();
  const softRef = useRef(tier === "low"); // LOW: same reveal without the per-word blur filter. A ref, so a tier change never restarts the reveal.
  useEffect(() => { softRef.current = tier === "low"; }, [tier]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const soft = softRef.current;
    const words = el.querySelectorAll<HTMLElement>(".reveal-word");
    // Hydration-safe flag: words stay visible in the DOM until the client takes over the animation.
    setReady(true);
    if (reduced) { gsap.set(words, { yPercent: 0, opacity: 1, filter: "none" }); return; }
    if (hold) { gsap.set(words, { yPercent: 115, opacity: 0 }); return; }
    const tween = () => gsap.fromTo(words,
      { yPercent: 115, rotate: 3, opacity: 0, ...(soft ? {} : { filter: "blur(8px)" }) },
      { yPercent: 0, rotate: 0, opacity: 1, ...(soft ? {} : { filter: "blur(0px)" }), clearProps: "filter,willChange", duration: 1.15, ease: "power4.out", stagger: 0.07, delay });
    let st: ScrollTrigger | undefined;
    let tw: gsap.core.Tween | undefined;
    if (trigger === "scroll") {
      gsap.set(words, { yPercent: 115, opacity: 0 });
      st = ScrollTrigger.create({ trigger: el, start: "top 82%", once: true, onEnter: () => { tw = tween(); } });
    } else tw = tween();
    return () => { st?.kill(); tw?.kill(); gsap.killTweensOf(words); };
  }, [reduced, trigger, delay, hold]);

  const Tag = as as React.ElementType;
  return (
    <Tag ref={root} className={className} aria-label={lines.join(" ")} data-ready={ready}>
      {lines.map((line, li) => (
        <span key={li} aria-hidden className={`block overflow-hidden pb-[0.08em] ${lineClassName} ${italicLines.includes(li) ? "display-i" : ""}`}>
          {line.split(" ").map((w, wi) => (
            <span key={wi} className="reveal-word inline-block will-change-transform" style={{ marginRight: "0.26em", opacity: ready ? undefined : 0 }}>{w}</span>
          ))}
        </span>
      ))}
    </Tag>
  );
}
