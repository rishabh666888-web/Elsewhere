"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { usePortal } from "@/components/providers/PortalTransition";
import { usePrefersReducedMotion, useFinePointer } from "./useReducedMotion";

type Common = { children: React.ReactNode; variant?: "solid" | "ghost"; small?: boolean; className?: string; strength?: number; tint?: string };
type Props = Common & ({ href: string; onClick?: never; portal?: boolean } | { href?: never; onClick: () => void; portal?: never; type?: "button" | "submit"; disabled?: boolean });

/**
 * Pulled toward the pointer on fine-pointer devices; a plain, fully accessible button/link everywhere else.
 * v2: the bounding rect is measured once per hover (not per pointermove — that forced layout every event),
 * movement uses gsap.quickTo (one reusable tween), and tweens are killed on unmount.
 */
export function MagneticButton(props: Props) {
  const { children, variant = "solid", small, className = "", strength = 0.35, tint } = props;
  const ref = useRef<HTMLElement>(null);
  const rect = useRef<DOMRect | null>(null);
  const to = useRef<{ x: (v: number) => void; y: (v: number) => void } | null>(null);
  const reduced = usePrefersReducedMotion();
  const fine = useFinePointer();
  const { travel } = usePortal();
  const active = fine && !reduced;

  useEffect(() => {
    const el = ref.current;
    return () => { if (el) gsap.killTweensOf(el); to.current = null; };
  }, []);

  const enter = () => {
    if (!active || !ref.current) return;
    rect.current = ref.current.getBoundingClientRect();
    to.current ??= { x: gsap.quickTo(ref.current, "x", { duration: 0.4, ease: "power3.out" }), y: gsap.quickTo(ref.current, "y", { duration: 0.4, ease: "power3.out" }) };
  };
  const move = (e: React.PointerEvent) => {
    if (!active || !to.current) return;
    const r = rect.current ?? ref.current?.getBoundingClientRect();
    if (!r) return;
    to.current.x((e.clientX - (r.left + r.width / 2)) * strength);
    to.current.y((e.clientY - (r.top + r.height / 2)) * strength);
  };
  const leave = () => {
    if (!active || !ref.current) return;
    rect.current = null; to.current = null;
    gsap.to(ref.current, { x: 0, y: 0, duration: 0.7, ease: "elastic.out(1,0.4)", overwrite: true });
  };

  const cls = `btn ${variant === "ghost" ? "btn-ghost" : ""} ${small ? "btn-sm" : ""} ${className}`;
  const style = { ...(tint ? { "--btn-bg": tint } : {}), ...(variant === "solid" ? { background: "var(--btn-bg, var(--color-cyan))", color: "var(--color-void)" } : {}) } as React.CSSProperties;

  if (props.href !== undefined) {
    const { href } = props;
    return (
      <Link
        ref={ref as React.Ref<HTMLAnchorElement>} href={href} className={cls} style={style} data-cursor="hover"
        onPointerEnter={enter} onPointerMove={move} onPointerLeave={leave}
        onClick={(e) => {
          if (props.portal && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); travel(href, { tint }); }
        }}
      >{children}</Link>
    );
  }
  return (
    <button
      ref={ref as React.Ref<HTMLButtonElement>} type={props.type ?? "button"} className={cls} style={style} data-cursor="hover"
      disabled={props.disabled} onPointerEnter={enter} onPointerMove={move} onPointerLeave={leave} onClick={props.onClick}
    >{children}</button>
  );
}
