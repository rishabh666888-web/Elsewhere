"use client";
import type { CSSProperties } from "react";
import type { LocationView } from "@/server/queries";
import type { WorldPalette } from "@/db/schema";
import css from "@/styles/atlas-v2.module.css";

type Props = {
  loc: LocationView; palette: WorldPalette; visited: boolean; selected: boolean; onSelect: () => void; dim?: boolean;
  /** called when the marker receives keyboard focus (the Atlas uses it to pan the marker into view) */ onFocusMarker?: () => void;
};

const HIDDEN = "#9b8ad6";

/**
 * A beacon planted in the city: ground foot + stem + diamond, with a plaque and a hover/focus preview card.
 * States — unexplored (hollow, pulsing), visited (filled, check), hidden place (violet, dashed, seam glyph),
 * selected (locked ring, filled plaque). The foot sits exactly on the location's coordinate; size stays constant while zooming.
 * Public props are unchanged; `onFocusMarker` is optional.
 */
export function LocationMarker({ loc, palette, visited, selected, onSelect, dim, onFocusMarker }: Props) {
  const c = loc.hidden ? HIDDEN : palette.accent;
  const status = loc.hidden ? "hidden place" : visited ? "visited" : "unexplored";
  const flip = loc.x > 58;
  return (
    <button
      type="button" data-marker data-state={status} onClick={onSelect} onFocus={onFocusMarker} aria-pressed={selected}
      aria-label={`${loc.name}, ${status}${loc.artifactTotal ? `, ${loc.artifactFound} of ${loc.artifactTotal} artifacts found` : ""}. Coordinates ${loc.coordinates}`}
      className={css.marker} style={{ left: `${loc.x}%`, top: `${loc.y}%`, zIndex: selected ? 5 : 1, opacity: dim && !selected ? 0.55 : 1, ["--mc" as string]: c, ["--ink" as string]: palette.ink } as CSSProperties}
    >
      <span className={css.markerInner}>
        <span className={css.hit}>
          {!visited && <><span aria-hidden className={css.pulse} /><span aria-hidden className={`${css.pulse} ${css.pulse2}`} /></>}
          {selected && <span aria-hidden className={css.lock} />}
          <svg viewBox="0 0 24 24" className={`${css.beacon} h-7 w-7`} aria-hidden style={{ filter: `drop-shadow(0 0 5px ${c})` }}>
            <path d="M12 1.5 22.5 12 12 22.5 1.5 12Z" fill={visited ? c : "#080b12"} stroke={c} strokeWidth="1.6" strokeDasharray={loc.hidden ? "3 2.4" : undefined} />
            {visited ? <path d="m8 12 3 3 5-6" fill="none" stroke="#080b12" strokeWidth="2" /> : loc.hidden ? <path d="M12 7.5v5l3 2" fill="none" stroke={c} strokeWidth="1.6" strokeLinecap="round" /> : <circle cx="12" cy="12" r="2.4" fill={c} />}
          </svg>
        </span>
        <span aria-hidden className={css.stem} />
        <span aria-hidden className={css.foot} />
        <span aria-hidden className={`${css.tag} ${selected ? css.tagSel : ""}`}>{loc.name}</span>
        <span aria-hidden className={`${css.preview} ${flip ? css.previewL : css.previewR}`}>
          <span className="display block text-xl leading-tight" style={{ color: palette.ink }}>{loc.name}</span>
          <span className="mono mt-1 block" style={{ color: c }}>{loc.hidden ? "Hidden place" : visited ? "Visited" : "Unexplored"} · {loc.coordinates}</span>
          <span className="mt-2 block text-[0.8rem] leading-snug" style={{ color: "rgba(241,237,227,.7)" }}>{loc.description.length > 100 ? `${loc.description.slice(0, 96).trim()}…` : loc.description}</span>
          {loc.artifactTotal > 0 && <span className="mono mt-2 block" style={{ color: c }}>{loc.artifactFound}/{loc.artifactTotal} artifacts found</span>}
          <span className="mono mt-2 block" style={{ color: "rgba(241,237,227,.5)" }}>Select to inspect</span>
        </span>
      </span>
    </button>
  );
}
