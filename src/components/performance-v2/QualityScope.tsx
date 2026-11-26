"use client";
import { useRef, type CSSProperties, type ReactNode } from "react";
import { useActive, useQuality } from "./useQuality";
import css from "./performance-v2.module.css";

/**
 * Wraps a decorative subtree and exposes its quality state as `data-quality` / `data-ambient`.
 * Ambient CSS loops inside pause automatically when offscreen, on LOW, or under reduced motion.
 * Children may be server-rendered (WorldScene is a server-compatible component).
 */
export function QualityScope({ children, className = "", style, as: Tag = "div" }: { children: ReactNode; className?: string; style?: CSSProperties; as?: "div" | "section" | "span" }) {
  const ref = useRef<HTMLDivElement>(null);
  const { tier, profile } = useQuality();
  const active = useActive(ref);
  const ambient = profile.ambient && active;
  const T = Tag as React.ElementType;
  return <T ref={ref} className={`${css.scope} ${className}`} style={style} data-quality={tier} data-ambient={ambient ? "on" : "off"}>{children}</T>;
}
