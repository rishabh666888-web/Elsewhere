"use client";
import Link from "next/link";
import { usePortal } from "@/components/providers/PortalTransition";

/**
 * A real link (works with middle-click, copy-link and no JS) that plays the portal crossing on a normal click.
 * `onEnter` runs at the same moment as the route transition starts, so the hero's own zoom never adds delay.
 */
export function EnterButton({ href, children, ghost = false, tint, label, onEnter, className = "" }: {
  href: string; children: React.ReactNode; ghost?: boolean; tint?: string; label?: string; onEnter?: () => void; className?: string;
}) {
  const { travel } = usePortal();
  return (
    <Link
      href={href} data-cursor="hover" className={`btn ${ghost ? "btn-ghost" : ""} ${className}`}
      style={tint && !ghost ? ({ "--btn-bg": tint } as React.CSSProperties) : undefined}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault(); onEnter?.(); travel(href, { tint, label });
      }}
    >{children}</Link>
  );
}
