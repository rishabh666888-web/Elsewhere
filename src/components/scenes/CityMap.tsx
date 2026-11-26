"use client";
import { memo, useId, useRef } from "react";
import { MAP_H, MAP_W, ELEV, SITES, cityBlocks, riverHalf, riverY, sitePx, type Block } from "@/lib/city";
import { mix } from "@/lib/color";
import { rd, rngFor } from "@/lib/rng";
import { REALITY_META, type Reality } from "@/lib/realities";
import { ParticleField } from "@/components/fx/ParticleField";
import { useActive, useQuality } from "@/components/performance-v2/useQuality";
import css from "@/styles/atlas-v2.module.css";

type Skin = { ground: string; road: string; front: string; east: string; top: string; edge: string; water: string; waterEdge: string };
const SKINS: Record<Reality, Skin> = {
  nocturne: { ground: "#0a0820", road: "#05040f", front: "#140f33", east: "#0b0824", top: "#231a52", edge: "#ff3d9a", water: "#0d1a4a", waterEdge: "#4a7bff" },
  verdant: { ground: "#2d3d1c", road: "#3a2f1d", front: "#3c5b34", east: "#243a22", top: "#5f8a45", edge: "#c9e38a", water: "#2a6e63", waterEdge: "#8fe3c0" },
  abyss: { ground: "#021019", road: "#020d15", front: "#083543", east: "#04202b", top: "#0c4a5d", edge: "#7ffbe8", water: "#052a3d", waterEdge: "#14c8d6" },
};

function blockFaces(b: { x: number; y: number; w: number; h: number; hgt: number }, ruinCut = 0) {
  const hg = b.hgt * (1 - ruinCut), ex = ELEV.x * hg, ey = ELEV.y * hg;
  const front = `${b.x},${b.y + b.h} ${b.x + b.w},${b.y + b.h} ${b.x + b.w + ex},${b.y + b.h + ey} ${b.x + ex},${b.y + b.h + ey}`;
  const east = `${b.x + b.w},${b.y} ${b.x + b.w},${b.y + b.h} ${b.x + b.w + ex},${b.y + b.h + ey} ${b.x + b.w + ex},${b.y + ey}`;
  const top = { x: b.x + ex, y: b.y + ey };
  return { front, east, top, ex, ey, hg };
}

/** Which blocks carry a living (animated) detail. Those details are drawn in the overlay, never in the static base. */
const flickers = (r: Reality, b: Block) => r === "nocturne" && b.shade > 0.55 && b.shade > 0.88;
const sways = (r: Reality, b: Block) => r === "verdant" && b.shade > 0.2 && b.seed % 5 === 0;
const glows = (r: Reality, b: Block) => r === "abyss" && b.seed % 6 === 0;
const cutFor = (r: Reality, b: Block) => (r === "abyss" && b.ruin ? 0.5 : r === "verdant" && b.ruin ? 0.18 : 0);
const VEG = ["#2f6b2a", "#4f9a3d", "#7fcf6a"];

function Landmark({ slot, reality, skin, unlocked }: { slot: string; reality: Reality; skin: Skin; unlocked: boolean }) {
  const s = SITES.find((x) => x.slot === slot)!;
  const { x, y } = sitePx(s);
  const m = REALITY_META[reality].palette;
  const neon = reality === "nocturne";
  const glow = (c: string) => ({ filter: `drop-shadow(0 0 6px ${c})` });

  if (slot === "A") return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-86" y="-8" width="172" height="26" fill={skin.east} /><rect x="-86" y="-8" width="172" height="8" fill={skin.top} />
      <path d={`M-96 -4 Q0 -${neon ? 52 : 60} 96 -4`} fill={reality === "verdant" ? "#9fe8c8" : "none"} fillOpacity=".25" stroke={reality === "verdant" ? "#c9f5df" : m.accent} strokeWidth="2" style={neon ? glow(m.accent) : undefined} />
      {[-60, -20, 20, 60].map((cx) => <line key={cx} x1={cx} y1="-8" x2={cx} y2="-30" stroke={skin.edge} strokeOpacity=".7" />)}
      <line x1="-100" y1="26" x2="100" y2="26" stroke={skin.edge} strokeOpacity=".8" /><line x1="-100" y1="31" x2="100" y2="31" stroke={skin.edge} strokeOpacity=".8" />
      {reality === "abyss" && [-50, 10, 60].map((cx) => <g key={cx}><rect x={cx - 18} y="12" width="36" height="12" fill="#09313f" stroke={m.primary} /><rect x={cx - 12} y="15" width="24" height="3" fill={m.accent} style={{ animation: "breathe 3s infinite" }} /></g>)}
    </g>
  );
  if (slot === "B") return (
    <g transform={`translate(${x} ${y})`}>
      {reality === "verdant" ? (
        <g>{[56, 42, 28, 14].map((r, i) => <ellipse key={r} cx="0" cy={-i * 6} rx={r} ry={r * 0.5} fill={mix("#3c5b34", "#c8e07a", i / 4)} stroke="#e8f5b0" strokeOpacity=".35" />)}<circle cx="0" cy="-26" r="6" fill="#f2c14e" /></g>
      ) : (
        <g><ellipse cx="0" cy="12" rx="52" ry="24" fill={skin.east} /><rect x="-44" y="-30" width="88" height="42" fill={skin.front} /><ellipse cx="0" cy="-30" rx="44" ry="20" fill={skin.top} stroke={skin.edge} strokeOpacity=".8" style={neon ? glow(m.accent) : undefined} />
          <path d="M-8 -34 L12 -52 L22 -46 L2 -28z" fill={reality === "abyss" ? m.accent : "#fff"} opacity=".8" />
          {reality === "abyss" && <ellipse cx="0" cy="-30" rx="44" ry="20" fill="none" stroke={m.accent} strokeDasharray="4 6" style={{ animation: "breathe 4s infinite" }} />}</g>
      )}
    </g>
  );
  if (slot === "C") return (
    <g transform={`translate(${x} ${y})`}>
      {reality === "nocturne" && <g>{Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return <rect key={i} x={rd(Math.cos(a) * 54) - 10} y={rd(Math.sin(a) * 28) - 7} width="20" height="14" fill={skin.front} stroke={i % 2 ? m.accent : m.primary} style={{ animation: `flicker ${3 + (i % 4)}s infinite` }} />; })}<ellipse cx="0" cy="0" rx="22" ry="12" fill={skin.top} stroke={m.accent} style={glow(m.accent)} /></g>}
      {reality === "verdant" && <g>{Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2; return <path key={i} d={`M0 0 Q ${rd(Math.cos(a) * 38)} ${rd(Math.sin(a) * 18)} ${rd(Math.cos(a) * 74)} ${rd(Math.sin(a) * 36)}`} stroke="#6b4a24" strokeWidth="5" fill="none" strokeLinecap="round" />; })}<circle cx="0" cy="-12" r="40" fill="#2f6b2a" /><circle cx="-14" cy="-22" r="24" fill="#4f9a3d" /><circle cx="16" cy="-18" r="18" fill="#7fcf6a" opacity=".9" /><circle cx="2" cy="-2" r="6" fill="#f2c14e" opacity=".9" /></g>}
      {reality === "abyss" && <g><ellipse cx="0" cy="16" rx="26" ry="10" fill={skin.east} /><rect x="-10" y="-52" width="20" height="68" fill={skin.front} stroke={m.primary} strokeOpacity=".7" /><rect x="-14" y="-62" width="28" height="12" fill={m.accent} opacity=".95" /><g style={{ transformOrigin: "0 -56px", animation: "beam 8s linear infinite" }}><polygon points="0,-56 130,-92 130,-20" fill={m.accent} opacity=".16" /></g></g>}
    </g>
  );
  if (slot === "D") return (
    <g transform={`translate(${x} ${y})`}>
      {reality === "abyss" ? (
        <g><ellipse cx="0" cy="10" rx="42" ry="16" fill={skin.east} /><path d="M-38 8 a38 38 0 0 1 76 0z" fill={skin.front} stroke={m.accent} />{[1, 2, 3].map((i) => <circle key={i} cx="0" cy="-6" r={i * 18} fill="none" stroke={m.accent} strokeOpacity={0.5 - i * 0.12} style={{ transformOrigin: "0 -6px", animation: `pulse-ring ${3 + i}s ease-out ${i * 0.7}s infinite` }} />)}</g>
      ) : (
        <g>{[0, 1, 2, 3].map((i) => <g key={i}><rect x={-50 + i * 8} y={8 - i * 12} width={100 - i * 16} height="14" fill={mix(skin.east, skin.top, i / 4)} /><rect x={-50 + i * 8} y={8 - i * 12} width={100 - i * 16} height="3" fill={reality === "nocturne" ? m.primary : "#c8e07a"} opacity=".8" /></g>)}{reality === "verdant" && [-40, -10, 24, 44].map((cx, i) => <circle key={i} cx={cx} cy={-4 + (i % 2) * 14} r={8 + (i % 3) * 3} fill="#4f9a3d" opacity=".85" />)}</g>
      )}
    </g>
  );
  if (slot === "E" && unlocked) return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="0" cy="0" rx="40" ry="54" fill="none" stroke="#9b8ad6" strokeWidth="9" opacity=".16" /><ellipse cx="0" cy="0" rx="34" ry="46" fill="none" stroke="#9b8ad6" strokeWidth="2" style={{ animation: "breathe 3s infinite" }} />
      <ellipse cx="0" cy="0" rx="20" ry="30" fill="#9b8ad6" opacity=".25" /><text y="4" textAnchor="middle" fontFamily="monospace" fontSize="10" fill="#f1ede3">03:17</text>
    </g>
  );
  return null;
}


/* ───────── static base: ground, river, streets, the shared skyline footprint. Nothing in here animates. ───────── */
function CityBaseInner({ reality }: { reality: Reality }) {
  const uid = useId().replace(/:/g, "");
  const skin = SKINS[reality];
  const pal = REALITY_META[reality].palette;
  const blocks = cityBlocks();
  const rnd = rngFor(`skin-${reality}`);
  const rg = rngFor(`ground-${reality}`);

  const riverTop: string[] = [], riverBot: string[] = [];
  for (let x = -20; x <= MAP_W + 20; x += 30) { riverTop.push(`${x},${riverY(x) - riverHalf(x)}`); riverBot.unshift(`${x},${riverY(x) + riverHalf(x)}`); }
  const transit = ["M0 337 H380 L470 427 H1200", "M520 0 V260 L610 350 V760", "M0 590 H260 L340 520 H760 L840 590 H1200"];
  const river = [...riverTop, ...riverBot].join(" ");

  return (
    <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} className="block h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden focusable="false">
      <defs>
        <radialGradient id={`sun${uid}`} cx=".12" cy=".05" r=".9"><stop offset="0" stopColor="#ffe08a" stopOpacity=".55" /><stop offset=".5" stopColor="#ffd27a" stopOpacity=".12" /><stop offset="1" stopColor="#ffd27a" stopOpacity="0" /></radialGradient>
        <linearGradient id={`fsh${uid}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity={reality === "verdant" ? 0.34 : 0.5} /></linearGradient>
        <linearGradient id={`esh${uid}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#000" stopOpacity=".12" /><stop offset="1" stopColor="#000" stopOpacity=".42" /></linearGradient>
      </defs>
      <rect width={MAP_W} height={MAP_H} fill={skin.ground} />
      <rect width={MAP_W} height={MAP_H} fill={skin.road} opacity=".55" />
      {/* water: a wide faint stroke stands in for the old animated-free drop-shadow */}
      {reality === "nocturne" && <polygon points={river} fill="none" stroke={skin.waterEdge} strokeOpacity=".22" strokeWidth="9" strokeLinejoin="round" />}
      <polygon points={river} fill={skin.water} stroke={skin.waterEdge} strokeOpacity={reality === "nocturne" ? 0.9 : 0.45} strokeWidth="2" />
      {reality === "verdant" && Array.from({ length: 26 }, (_, i) => { const x = 20 + i * 46; return <ellipse key={i} cx={x} cy={riverY(x) + (rnd() - 0.5) * riverHalf(x)} rx={8 + rnd() * 8} ry="3.5" fill="#bff5d8" opacity=".35" />; })}
      {reality === "abyss" && Array.from({ length: 14 }, (_, i) => { const x = 40 + i * 88; return <ellipse key={i} cx={x} cy={riverY(x)} rx={30} ry="2.2" fill="#7ffbe8" opacity=".12" />; })}

      {/* NOCTURNE: lit transit / VERDANT: overgrown paths / ABYSS: flooded avenues */}
      {reality === "nocturne" && transit.map((d, i) => (
        <g key={i}><path d={d} fill="none" stroke="#4a7bff" strokeWidth="7" opacity=".16" /><path d={d} fill="none" stroke={i === 1 ? "#ff3d9a" : "#7fe7eb"} strokeWidth="2" strokeDasharray="14 22" opacity=".85" /></g>
      ))}
      {reality === "verdant" && transit.map((d, i) => <path key={i} d={d} fill="none" stroke="#7fcf6a" strokeWidth="3" strokeDasharray="2 7" opacity=".55" strokeLinecap="round" />)}
      {reality === "abyss" && transit.map((d, i) => <path key={i} d={d} fill="none" stroke="#14c8d6" strokeWidth="1.5" strokeDasharray="1 11" opacity=".5" strokeLinecap="round" />)}

      {/* ground character: wet neon pools / moss / silt ripples (static, drawn once) */}
      {reality === "nocturne" && Array.from({ length: 22 }, (_, i) => { const x = 40 + rg() * (MAP_W - 80), y = 40 + rg() * (MAP_H - 80), c = i % 3 === 0 ? "#7fe7eb" : "#ff3d9a"; return <ellipse key={i} cx={x} cy={y} rx={34 + rg() * 60} ry={5 + rg() * 8} fill={c} opacity={0.06 + rg() * 0.07} />; })}
      {reality === "verdant" && Array.from({ length: 34 }, (_, i) => <ellipse key={i} cx={rg() * MAP_W} cy={rg() * MAP_H} rx={26 + rg() * 50} ry={10 + rg() * 20} fill={i % 2 ? "#6a9a3c" : "#3f7d34"} opacity={0.2 + rg() * 0.14} />)}
      {reality === "abyss" && Array.from({ length: 46 }, (_, i) => { const x = rg() * MAP_W, y = rg() * MAP_H, w = 30 + rg() * 60; return <path key={i} d={`M${rd(x)} ${rd(y)} q${rd(w / 2)} -7 ${rd(w)} 0`} fill="none" stroke="#14c8d6" strokeOpacity=".14" strokeWidth="1.4" />; })}

      {/* long cast shadows: gives every block real ground contact and depth (one polygon each, never animated) */}
      <g opacity={reality === "nocturne" ? 0.5 : reality === "verdant" ? 0.3 : 0.42}>
        {blocks.map((b, i) => { const k = 1 - cutFor(reality, b), sx = b.hgt * k * 0.42, sy = b.hgt * k * 0.3; return <polygon key={i} fill={reality === "verdant" ? "#10200c" : "#000"} points={`${b.x},${b.y + b.h} ${b.x + b.w},${b.y} ${b.x + b.w + sx},${b.y + sy} ${b.x + b.w + sx},${b.y + b.h + sy} ${b.x + sx},${b.y + b.h + sy}`} />; })}
      </g>

      {/* the shared skyline footprint: identical in every reality, rewritten per skin */}
      {blocks.map((b, i) => {
        const f = blockFaces(b, cutFor(reality, b));
        const fs = mix(skin.front, "#000", b.shade * 0.3), es = mix(skin.east, "#000", b.shade * 0.25), ts = mix(skin.top, "#fff", b.shade * 0.1);
        const neonEdge = reality === "nocturne" && i % 3 === 0;
        return (
          <g key={i}>
            <polygon points={f.front} fill={fs} /><polygon points={f.east} fill={es} />
            <polygon points={f.front} fill={`url(#fsh${uid})`} /><polygon points={f.east} fill={`url(#esh${uid})`} />
            {reality === "nocturne" && b.shade > 0.55 && !flickers(reality, b) && Array.from({ length: 3 }, (_, k) => <rect key={k} x={b.x + 6 + k * (b.w / 3.4)} y={b.y + b.h + f.ey * 0.45} width="4" height="5" fill={k % 2 ? pal.accent : pal.primary} opacity=".85" />)}
            {reality === "abyss" && b.ruin ? (
              <polygon points={`${f.top.x},${f.top.y} ${f.top.x + b.w * 0.6},${f.top.y} ${f.top.x + b.w},${f.top.y + b.h * 0.35} ${f.top.x + b.w},${f.top.y + b.h} ${f.top.x},${f.top.y + b.h}`} fill={ts} />
            ) : (
              <>
                {neonEdge && <rect x={f.top.x} y={f.top.y} width={b.w} height={b.h} fill="none" stroke={skin.edge} strokeOpacity=".22" strokeWidth="5" />}
                <rect x={f.top.x} y={f.top.y} width={b.w} height={b.h} fill={ts} stroke={neonEdge || reality === "abyss" ? skin.edge : "none"} strokeOpacity={reality === "abyss" ? 0.35 : 0.9} strokeWidth="1" />
              </>
            )}
            <line x1={f.top.x} y1={f.top.y + b.h} x2={f.top.x + b.w} y2={f.top.y + b.h} stroke={skin.edge} strokeOpacity={reality === "verdant" ? 0.55 : 0.4} strokeWidth="1.2" />
            {reality === "nocturne" && b.hgt > 74 && <g><line x1={f.top.x + b.w * 0.5} y1={f.top.y} x2={f.top.x + b.w * 0.5} y2={f.top.y - 10 - (b.seed % 9)} stroke="#ff3d9a" strokeOpacity=".55" strokeWidth=".8" /><circle cx={f.top.x + b.w * 0.5} cy={f.top.y - 10 - (b.seed % 9)} r="1.5" fill="#ff7ab8" /></g>}
            {reality === "nocturne" && b.seed % 5 === 0 && <line x1={b.x + b.w * 0.82} y1={b.y + b.h} x2={b.x + b.w * 0.82 + f.ex} y2={b.y + b.h + f.ey} stroke="#7fe7eb" strokeOpacity=".5" strokeWidth="1.6" />}
            {reality === "nocturne" && b.seed % 4 === 1 && <rect x={f.top.x + 6} y={f.top.y + 6} width={b.w * 0.4} height="3" fill="#7fe7eb" opacity=".6" />}
            {reality === "abyss" && b.ruin && b.seed % 3 === 0 && <path d={`M${rd(b.x + b.w * 0.3)} ${rd(b.y + b.h + f.ey)} q7 -13 0 -24 q-7 -13 0 -25`} stroke="#3ddc97" strokeOpacity=".6" strokeWidth="2.2" fill="none" strokeLinecap="round" />}
            {reality === "verdant" && b.hgt > 40 && <rect x={f.top.x + b.w * 0.18} y={f.top.y + b.h * 0.2} width={b.w * 0.3} height={b.h * 0.25} fill="#a8d86a" opacity=".5" />}
            {reality === "verdant" && b.shade > 0.2 && [0, 1, 2].map((k) => {
              const r2 = rngFor(`veg${b.seed}${k}`);
              const cx = f.top.x + r2() * b.w, cy = f.top.y + r2() * b.h, rad = 6 + r2() * 12;
              return <circle key={k} cx={cx} cy={cy} r={rad} fill={VEG[k]} opacity=".92" />;
            })}
            {reality === "verdant" && b.seed % 4 === 0 && <path d={`M${b.x + b.w},${b.y + b.h} q-6 ${f.ey * 0.4} 0 ${f.ey * 0.9}`} stroke="#6fd05a" strokeWidth="2.5" fill="none" />}
            {reality === "abyss" && b.seed % 6 !== 0 && b.seed % 9 === 0 && <circle cx={f.top.x + b.w * 0.5} cy={f.top.y + b.h * 0.5} r="2.2" fill="#7ffbe8" opacity=".8" />}
          </g>
        );
      })}
      {reality === "verdant" && Array.from({ length: 16 }, (_, i) => { const r = 46 + rg() * 52; return <g key={i}><circle cx={rg() * MAP_W} cy={rg() * MAP_H} r={r} fill="#2c6a2a" opacity=".2" /></g>; })}
      {reality === "verdant" && <rect width={MAP_W} height={MAP_H} fill={`url(#sun${uid})`} />}
    </svg>
  );
}
const CityBase = memo(CityBaseInner);

/* ───────── living layer: landmarks + the few details that move. Small shapes only, so repaints stay tiny. ───────── */
function CityOverlayInner({ reality, unlockedSeam, living }: { reality: Reality; unlockedSeam: boolean; living: boolean }) {
  const skin = SKINS[reality];
  const pal = REALITY_META[reality].palette;
  const blocks = cityBlocks();
  const flick = living ? blocks.filter((b) => flickers(reality, b)) : [];
  const sway = living ? blocks.filter((b) => sways(reality, b)).slice(0, 9) : [];
  const dots = living ? blocks.filter((b) => glows(reality, b)) : [];
  return (
    <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} className="absolute inset-0 block h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden focusable="false">
      {flick.map((b) => { const f = blockFaces(b, cutFor(reality, b)); return <g key={b.seed}>{[0, 1, 2].map((k) => <rect key={k} x={b.x + 6 + k * (b.w / 3.4)} y={b.y + b.h + f.ey * 0.45} width="4" height="5" fill={k % 2 ? pal.accent : pal.primary} opacity=".85" style={{ animation: `flicker ${3 + k}s infinite` }} />)}</g>; })}
      {sway.map((b) => {
        const f = blockFaces(b, cutFor(reality, b)); const k = 1; const r2 = rngFor(`veg${b.seed}${k}`);
        const cx = f.top.x + r2() * b.w, cy = f.top.y + r2() * b.h, rad = 6 + r2() * 12;
        return <circle key={b.seed} cx={cx} cy={cy} r={rad} fill={VEG[k]} style={{ transformBox: "fill-box", transformOrigin: "50% 100%", animation: `sway ${4 + (b.seed % 4)}s ease-in-out infinite` }} />;
      })}
      {dots.map((b) => { const f = blockFaces(b, cutFor(reality, b)); return <g key={b.seed}><circle cx={f.top.x + b.w * 0.5} cy={f.top.y + b.h * 0.5} r="6" fill="#7ffbe8" opacity=".14" /><circle cx={f.top.x + b.w * 0.5} cy={f.top.y + b.h * 0.5} r="2.2" fill="#7ffbe8" style={{ animation: `breathe ${2 + (b.seed % 4)}s infinite` }} /></g>; })}
      {SITES.map((s) => <Landmark key={s.slot} slot={s.slot} reality={reality} skin={skin} unlocked={unlockedSeam} />)}
      {reality === "nocturne" && <g fontFamily="monospace" fontSize="9" fill="#ff3d9a" opacity=".9"><text x="140" y="300" style={living ? { animation: "flicker 6s infinite" } : undefined}>NO SUN · OPEN 24H</text><text x="800" y="140" style={living ? { animation: "flicker 8s 1s infinite" } : undefined}>DAWN 05:40</text><text x="520" y="690" style={living ? { animation: "flicker 5s 2s infinite" } : undefined}>03:17 SERVICE</text></g>}
    </svg>
  );
}
const CityOverlay = memo(CityOverlayInner);

const CAUSTIC = "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='420' height='420'><filter id='c' x='0' y='0' width='100%' height='100%'><feTurbulence type='turbulence' baseFrequency='.011 .017' numOctaves='3' seed='7'/><feColorMatrix values='0 0 0 0 .5  0 0 0 0 1  0 0 0 0 1  9 0 0 0 -3.1'/></filter><rect width='100%' height='100%' filter='url(%23c)'/></svg>\")";

const GRADE: Record<Reality, string> = {
  nocturne: "linear-gradient(180deg, rgba(10,8,32,.55) 0%, transparent 38%, rgba(255,61,154,.16) 100%)",
  verdant: "radial-gradient(ellipse at 10% 0%, rgba(255,224,138,.34), transparent 58%), linear-gradient(180deg, transparent 55%, rgba(20,52,24,.38) 100%)",
  abyss: "linear-gradient(180deg, rgba(20,200,214,.2) 0%, transparent 34%, rgba(2,16,25,.62) 100%)",
};
const FOG: Record<Reality, { x: number; y: number; r: number }[]> = {
  nocturne: [{ x: 18, y: 33, r: 28 }, { x: 63, y: 47, r: 33 }, { x: 82, y: 82, r: 26 }],
  verdant: [{ x: 30, y: 60, r: 22 }, { x: 74, y: 30, r: 20 }],
  abyss: [{ x: 22, y: 40, r: 30 }, { x: 58, y: 70, r: 34 }, { x: 84, y: 38, r: 26 }],
};
const SHAFTS: Record<Reality, { x: number; w: number; o: number; c: string }[]> = {
  nocturne: [],
  verdant: [{ x: 17, w: 14, o: 0.2, c: "#ffe9a8" }, { x: 35, w: 12, o: 0.18, c: "#ffe9a8" }, { x: 53, w: 13, o: 0.2, c: "#ffe9a8" }],
  abyss: [{ x: 10, w: 11, o: 0.08, c: "#7ffbe8" }, { x: 32, w: 11, o: 0.07, c: "#7ffbe8" }, { x: 58, w: 12, o: 0.08, c: "#7ffbe8" }, { x: 80, w: 11, o: 0.07, c: "#7ffbe8" }],
};

/**
 * One reality skin of the shared city, with its own light, weather and particles.
 * v2 layering: a static base (rasterised once, never repainted by animation) + a small living overlay + HTML
 * atmosphere (fog, light shafts, caustics) that animate on the compositor. Cost follows the quality tier,
 * and ambient motion pauses while offscreen. Props are unchanged; `ambient={false}` forces a still frame.
 */
export function CityMap({ reality, unlockedSeam = false, particles = true, ambient = true }: { reality: Reality; unlockedSeam?: boolean; particles?: boolean; ambient?: boolean }) {
  const p = REALITY_META[reality].palette;
  const ref = useRef<HTMLDivElement>(null);
  const { tier, profile } = useQuality();
  const active = useActive(ref);
  const living = ambient && profile.ambient && active;
  return (
    <div ref={ref} className={`absolute inset-0 overflow-hidden ${css.scene}`} data-reality={reality} data-quality={tier} data-ambient={living ? "on" : "off"}>
      <div className={`absolute inset-0 ${css.base}`}><CityBase reality={reality} /></div>
      <div className={`absolute inset-0 ${css.grade}`} style={{ background: GRADE[reality] }} aria-hidden />
      {tier !== "low" && FOG[reality].map((f, i) => (
        <div key={i} aria-hidden className={`${css.fog} pointer-events-none`} style={{ left: `${f.x - f.r}%`, top: `${f.y - f.r * 0.45}%`, width: `${f.r * 2}%`, height: `${f.r * 0.9}%`, background: `radial-gradient(ellipse at center, ${p.primary}${reality === "nocturne" ? "55" : "30"} 0%, transparent 68%)`, ["--dur" as string]: `${28 + i * 9}s`, ["--delay" as string]: `${i * -7}s` }} />
      ))}
      {SHAFTS[reality].map((s, i) => (
        <div key={i} aria-hidden className={`${css.shaft} pointer-events-none`} style={{ left: `${s.x}%`, width: `${s.w}%`, background: `linear-gradient(180deg, ${s.c}, transparent 92%)`, clipPath: "polygon(30% 0, 70% 0, 100% 100%, 0 100%)", ["--o" as string]: s.o, ["--dur" as string]: `${9 + i * 3}s` }} />
      ))}
      <CityOverlay reality={reality} unlockedSeam={unlockedSeam} living={tier !== "low"} />
      {reality === "abyss" && tier !== "low" && <div aria-hidden className={`${css.caustic} pointer-events-none`} style={{ backgroundImage: CAUSTIC, backgroundSize: "420px" }} />}
      {reality === "nocturne" && <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[.07]" style={{ backgroundImage: "repeating-linear-gradient(0deg, #7fe7eb 0 1px, transparent 1px 4px)" }} />}
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(ellipse at 50% 50%, transparent 52%, rgba(0,0,0,.7) 100%)" }} />
      {particles && <ParticleField seed={`atlas-${reality}`} kind={reality === "nocturne" ? "fall" : reality === "verdant" ? "drift" : "rise"} count={reality === "nocturne" ? 34 : 26} size={reality === "nocturne" ? [1, 1.6] : [2, 5]} color={reality === "verdant" ? "#ffe08a" : reality === "abyss" ? "#bffcf2" : p.accent} opacity={0.75} />}
    </div>
  );
}
