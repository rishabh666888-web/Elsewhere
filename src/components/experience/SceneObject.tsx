"use client";
import type { ReactNode } from "react";

export type SceneProps = {
  flags: Set<string>;
  stage: string;
  /** actionIds currently available (and not yet done) in this scene. */
  avail: Set<string>;
  /** last puzzle feedback (per-slot "ok" | "close" | "off"), for scene reactions to attempts. */
  feedback: { actionId: string; perSlot?: string[] } | null;
  /** live (client-only, cosmetic) dial values while a puzzle is open, so scene art can preview a setting. */
  preview: Record<string, number>;
  accent: string;
  objects: ObjectHooks;
};

export type ObjectHooks = {
  /** Render a focusable, anchored hotspot around `children`. */
  Object: (p: ObjectProps) => ReactNode;
};

export type ObjectProps = { id: string; x: number; y: number; w: number; h: number; children?: ReactNode };

/**
 * A scene object is real scene art with an accessible hotspot around it, not a floating marker.
 * Rendering state (available / looked-at / idle) comes from the server's affordances.
 */
export function SceneObject({ id, label, x, y, w, h, state, onActivate, children }: {
  id: string; label: string; x: number; y: number; w: number; h: number;
  state: "available" | "again" | "idle"; onActivate: (id: string) => void; children?: ReactNode;
}) {
  const interactive = state !== "idle";
  return (
    <g
      className={`exp-obj${interactive ? " exp-live" : ""}`} data-object={id} data-state={state}
      role={interactive ? "button" : undefined} tabIndex={interactive ? 0 : undefined} aria-label={interactive ? label : undefined} aria-hidden={interactive ? undefined : true}
      onClick={interactive ? () => onActivate(id) : undefined}
      onKeyDown={interactive ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onActivate(id); } } : undefined}
    >
      {children}
      {interactive && (
        <>
          <rect className="exp-hit" x={x - 6} y={y - 6} width={w + 12} height={h + 12} rx={10} />
          <rect className="exp-ring" x={x - 6} y={y - 6} width={w + 12} height={h + 12} rx={10} />
          {state === "available" && <circle className="exp-pip" cx={x + w - 4} cy={y + 4} r={7} />}
          <g className="exp-tip" transform={`translate(${x + w / 2} ${Math.max(18, y - 14)})`}>
            <rect x={-Math.min(120, label.length * 4.2 + 14)} y={-14} width={Math.min(240, label.length * 8.4 + 28)} height={22} rx={3} />
            <text textAnchor="middle" y={1}>{label}</text>
          </g>
        </>
      )}
    </g>
  );
}

/** Scoped CSS for all scene objects (kept here so no global stylesheet needs to change). */
export const OBJECT_CSS = `
.exp-obj{outline:none}
.exp-hit{fill:transparent;cursor:pointer}
.exp-ring{fill:none;stroke:var(--exp-accent,#fff);stroke-width:2;opacity:0;transition:opacity .2s;pointer-events:none}
.exp-obj:hover .exp-ring,.exp-obj:focus-visible .exp-ring{opacity:.95}
.exp-obj:focus-visible .exp-ring{stroke-width:3;stroke-dasharray:6 4}
.exp-pip{fill:var(--exp-accent,#fff);stroke:#000;stroke-opacity:.5;pointer-events:none;transform-box:fill-box;transform-origin:center}
.exp-tip{opacity:0;pointer-events:none;transition:opacity .2s}
.exp-tip rect{fill:rgba(6,8,14,.88);stroke:var(--exp-accent,#fff);stroke-opacity:.5}
.exp-tip text{fill:#fff;font:600 13px ui-monospace,monospace;letter-spacing:.04em}
.exp-obj:hover .exp-tip,.exp-obj:focus-visible .exp-tip{opacity:1}
@media (prefers-reduced-motion:no-preference){.exp-pip{animation:exp-pulse 2.2s ease-in-out infinite}}
@keyframes exp-pulse{0%,100%{transform:scale(1);opacity:.95}50%{transform:scale(1.5);opacity:.45}}
.exp-t{transition:opacity 1.4s ease,transform 1.8s cubic-bezier(.2,.7,.2,1),fill .9s,stroke .9s}
@media (prefers-reduced-motion:reduce){.exp-t{transition:none!important}.exp-anim{animation:none!important}}
[data-scene-quality="low"] :is(.exp-pip,.exp-anim){animation:none!important}
@keyframes exp-flicker{0%,12%,20%,48%,100%{opacity:1}14%,45%{opacity:.25}22%{opacity:.7}}
@keyframes exp-sonar{0%{transform:scale(.3);opacity:.7}100%{transform:scale(1.6);opacity:0}}
@keyframes exp-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-12px)}}
@keyframes exp-turn{to{transform:rotate(360deg)}}
@keyframes exp-flow{to{stroke-dashoffset:-60}}
@keyframes exp-petal{0%{transform:translateY(-20px);opacity:0}15%{opacity:.9}100%{transform:translateY(520px) rotate(200deg);opacity:0}}
`;
