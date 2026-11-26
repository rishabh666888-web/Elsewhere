import { useId } from "react";
import type { WorldPalette } from "@/db/schema";
import { mix, alpha } from "@/lib/color";
import { rngFor, rd } from "@/lib/rng";
import { ATMOSPHERE_FX } from "@/lib/realities";
import type { SceneKind } from "@/lib/location-kinds";
import { ParticleField } from "@/components/fx/ParticleField";
import { WorldScene } from "./WorldScene";

const W = 1200, H = 700, VX = 600, VY = 320;

/** Each location gets its own composed set; palette and weather come from the world it belongs to. */
export function LocationScene({ kind, palette: p, atmosphere, seed, theme = "skyline" }: { kind: SceneKind; palette: WorldPalette; atmosphere: string; seed: string; theme?: string }) {
  const id = useId().replace(/:/g, "");
  const fx = ATMOSPHERE_FX[atmosphere] ?? ATMOSPHERE_FX.SPECTRAL;
  const rnd = rngFor(seed);
  const dark = mix(p.bg, "#000", 0.4), mid = mix(p.bg, p.surface, 0.8), lite = mix(p.surface, p.primary, 0.35);
  const depth = (n: number) => ({ transform: `translate3d(calc(var(--px, 0) * ${n}px), calc(var(--py, 0) * ${n * 0.35}px), 0)` });

  if (kind === "generic") return <WorldScene theme={theme} atmosphere={atmosphere} palette={p} seed={seed} className="absolute inset-0" />;

  const persp = (n: number, t: number) => rd(VX + (n - VX) * t);
  const floorLines = Array.from({ length: 9 }, (_, i) => rd(VY + (H - VY) * Math.pow((i + 1) / 9, 1.9)));
  const columns = [0.0, 0.28, 0.5, 0.66, 0.77].map((t) => t);

  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: p.bg }}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden focusable="false">
        <defs>
          <linearGradient id={`bg${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={dark} /><stop offset=".5" stopColor={mid} /><stop offset="1" stopColor={mix(p.surface, p.primary, 0.2)} /></linearGradient>
          <radialGradient id={`glow${id}`}><stop offset="0" stopColor={p.accent} stopOpacity=".9" /><stop offset="1" stopColor={p.accent} stopOpacity="0" /></radialGradient>
          <linearGradient id={`beam${id}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={p.accent} stopOpacity=".5" /><stop offset="1" stopColor={p.accent} stopOpacity="0" /></linearGradient>
          <linearGradient id={`shaft${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={p.accent} stopOpacity=".42" /><stop offset="1" stopColor={p.accent} stopOpacity="0" /></linearGradient>
        </defs>
        <rect width={W} height={H} fill={`url(#bg${id})`} />

        {(kind === "platform") && (
          <g>
            <g style={depth(-4)}>
              <rect x="520" y="190" width="160" height="72" fill={dark} stroke={p.primary} /><text x="600" y="236" textAnchor="middle" fontFamily="monospace" fontSize="38" fill={p.accent}>03:17</text>
              <rect x="560" y="296" width="80" height="30" fill={dark} /><rect x="566" y="302" width="68" height="6" fill={p.accent} opacity=".8" />
            </g>
            <polygon points={`0,${VY} ${W},${VY} ${W},${H} 0,${H}`} fill={mix(p.bg, p.surface, 0.5)} />
            {[-480, -300, -120, 120, 300, 480].map((o, i) => <line key={i} x1={VX} y1={VY} x2={VX + o * 2.4} y2={H} stroke={p.primary} strokeOpacity=".5" strokeWidth={i % 2 ? 2 : 3} />)}
            {floorLines.map((y, i) => <line key={i} x1={persp(0, (y - VY) / (H - VY))} y1={y} x2={persp(W, (y - VY) / (H - VY))} y2={y} stroke={p.primary} strokeOpacity=".16" />)}
            <polygon points={`${VX + 70},${VY} ${W},${VY + 70} ${W},${H} ${VX + 420},${H}`} fill={mix(p.surface, "#000", 0.2)} /><polyline points={`${VX + 70},${VY} ${VX + 420},${H}`} stroke={p.accent} strokeWidth="3" fill="none" />
            <g style={depth(14)}>{columns.map((t, i) => { const x = persp(120, 1 - t), w = 26 + (1 - t) * 70; return <g key={i}><rect x={x - w / 2} y={VY - 160 - (1 - t) * 160} width={w} height={H} fill={dark} /><circle cx={x} cy={VY - 160 - (1 - t) * 150} r={10 + (1 - t) * 16} fill={`url(#glow${id})`} /></g>; })}</g>
            <g style={depth(14)}>{columns.map((t, i) => { const x = persp(1080, 1 - t), w = 26 + (1 - t) * 70; return <g key={i}><rect x={x - w / 2} y={VY - 160 - (1 - t) * 160} width={w} height={H} fill={dark} /><circle cx={x} cy={VY - 160 - (1 - t) * 150} r={10 + (1 - t) * 16} fill={`url(#glow${id})`} /></g>; })}</g>
          </g>
        )}

        {kind === "dome" && (
          <g>
            <g opacity=".9">{Array.from({ length: 40 }, (_, i) => <circle key={i} cx={560 + rnd() * 80} cy={rnd() * 360} r={rnd() * 1.4 + 0.4} fill={p.ink} />)}</g>
            <path d={`M-20 ${H} L-20 330 A 640 560 0 0 1 ${W + 20} 330 L${W + 20} ${H}z`} fill={mid} />
            <rect x="548" y="0" width="104" height="400" fill={mix(p.bg, p.accent, 0.12)} />
            {Array.from({ length: 13 }, (_, i) => <path key={i} d={`M600 -40 Q ${i * 100 - 100} 260 ${i * 100 - 140} ${H}`} stroke={p.primary} strokeOpacity=".28" fill="none" strokeWidth="2" />)}
            <g style={depth(10)}><g transform="rotate(-38 480 560)"><rect x="240" y="540" width="520" height="50" fill={dark} stroke={p.accent} strokeOpacity=".7" /><rect x="720" y="530" width="60" height="70" fill={dark} stroke={p.accent} /></g></g>
            <ellipse cx="600" cy="640" rx="520" ry="80" fill="none" stroke={p.primary} strokeOpacity=".35" /><ellipse cx="600" cy="640" rx="320" ry="46" fill="none" stroke={p.primary} strokeOpacity=".5" />
          </g>
        )}

        {kind === "market" && (
          <g>
            <polygon points={`0,${VY} ${W},${VY} ${W},${H} 0,${H}`} fill={mix(p.bg, p.surface, 0.55)} />
            {floorLines.map((y, i) => <line key={i} x1="0" y1={y} x2={W} y2={y} stroke={p.primary} strokeOpacity=".12" />)}
            {[0, 1, 2, 3, 4].map((i) => { const t = 1 - i * 0.2, w = 150 + t * 190, h = 90 + t * 150, yb = VY + 60 + t * 230; return [-1, 1].map((s) => { const cx = VX + s * (130 + t * 380); return (
              <g key={`${i}${s}`} style={depth(5 + t * 12)}><rect x={cx - w / 2} y={yb - h} width={w} height={h} fill={dark} stroke={p.primary} strokeOpacity=".4" /><polygon points={`${cx - w / 2 - 12},${yb - h} ${cx + w / 2 + 12},${yb - h} ${cx + w / 2},${yb - h - 36 * t - 10} ${cx - w / 2},${yb - h - 36 * t - 10}`} fill={i % 2 ? p.accent : p.primary} opacity=".85" /><circle cx={cx} cy={yb - h * 0.5} r={7 + t * 10} fill={`url(#glow${id})`} style={{ animation: `breathe ${3 + i}s infinite` }} /></g>); }); })}
            <path d={`M0 120 Q 300 190 600 130 T ${W} 120`} stroke={p.primary} strokeOpacity=".4" fill="none" />{[120, 300, 480, 660, 840, 1020].map((x, i) => <circle key={x} cx={x} cy={150 + Math.round(Math.sin(i) * 14)} r="9" fill={p.accent} style={{ filter: `drop-shadow(0 0 8px ${p.accent})`, animation: `float-y ${4 + i}s ease-in-out infinite` }} />)}
          </g>
        )}

        {kind === "vault" && (
          <g>
            {[0, 1, 2, 3, 4, 5].map((i) => { const t = 1 - i * 0.16; const x0 = persp(0, t), x1 = persp(W, t), top = rd(VY - 300 * t), bot = rd(VY + 330 * t); return (
              <g key={i}>
                <rect x={x0} y={top} width={Math.max(10, (x1 - x0) * 0.2)} height={bot - top} fill={mix(dark, p.surface, 0.3 + i * 0.08)} stroke={p.primary} strokeOpacity=".3" />
                <rect x={x1 - Math.max(10, (x1 - x0) * 0.2)} y={top} width={Math.max(10, (x1 - x0) * 0.2)} height={bot - top} fill={mix(dark, p.surface, 0.3 + i * 0.08)} stroke={p.primary} strokeOpacity=".3" />
                {Array.from({ length: 7 }, (_, r) => <g key={r}><rect x={x0 + 4} y={top + 8 + (r * (bot - top - 16)) / 7} width={Math.max(8, (x1 - x0) * 0.2 - 8)} height={(bot - top) / 8} fill="none" stroke={p.accent} strokeOpacity=".35" /><rect x={x1 - Math.max(10, (x1 - x0) * 0.2) + 4} y={top + 8 + (r * (bot - top - 16)) / 7} width={Math.max(8, (x1 - x0) * 0.2 - 8)} height={(bot - top) / 8} fill="none" stroke={p.accent} strokeOpacity=".35" /></g>)}
              </g>); })}
            <polygon points={`${VX - 80},${VY + 40} ${VX + 80},${VY + 40} ${W - 260},${H} 260,${H}`} fill={mix(p.bg, p.surface, 0.5)} />
            <circle cx="600" cy="150" r="110" fill={`url(#glow${id})`} opacity=".55" /><line x1="600" y1="0" x2="600" y2="120" stroke={p.accent} strokeOpacity=".7" /><circle cx="600" cy="130" r="12" fill={p.accent} style={{ filter: `drop-shadow(0 0 14px ${p.accent})` }} />
          </g>
        )}

        {(kind === "cathedral" || kind === "greenhouse") && (
          <g>
            {[0, 1, 2, 3, 4].map((i) => { const w = 560 - i * 100, h = 640 - i * 100; return <path key={i} d={`M${600 - w / 2} ${H} V${H - h * 0.55} Q ${600 - w / 2} ${H - h} 600 ${H - h - 40} Q ${600 + w / 2} ${H - h} ${600 + w / 2} ${H - h * 0.55} V${H}`} fill={i === 4 ? `url(#glow${id})` : "none"} fillOpacity=".25" stroke={kind === "greenhouse" ? "#cfeee0" : p.primary} strokeOpacity={0.55 - i * 0.07} strokeWidth={4 - i * 0.5} />; })}
            {kind === "greenhouse" && Array.from({ length: 10 }, (_, i) => <line key={i} x1={600} y1={70} x2={i * 130 - 50} y2={H} stroke="#cfeee0" strokeOpacity=".2" />)}
            {kind === "cathedral" && Array.from({ length: 9 }, (_, i) => <path key={i} d={`M${100 + i * 125} 0 q ${20 + rnd() * 50} 220 ${(rnd() - 0.5) * 120} 360`} stroke={mix(p.surface, p.primary, 0.4)} strokeWidth={14 - (i % 3) * 3} fill="none" strokeLinecap="round" />)}
            {[300, 520, 740].map((x, i) => <polygon key={i} points={`${x},0 ${x + 60},0 ${x + 260},${H} ${x - 80},${H}`} fill={`url(#shaft${id})`} opacity={0.5} style={{ animation: `breathe ${7 + i * 2}s ease-in-out infinite` }} />)}
            <rect y={H - 90} width={W} height="90" fill={mix(p.bg, "#000", 0.35)} />
          </g>
        )}

        {kind === "garden" && (
          <g>
            <circle cx="900" cy="140" r="200" fill={`url(#glow${id})`} opacity=".5" /><circle cx="900" cy="140" r="54" fill={p.accent} />
            {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M-20 ${300 + i * 80} Q 300 ${250 + i * 80 + rnd() * 40} 600 ${300 + i * 80} T ${W + 20} ${300 + i * 80} V${H} H-20z`} fill={mix(mid, p.primary, 0.12 + i * 0.1)} stroke={p.accent} strokeOpacity=".25" />)}
            {Array.from({ length: 36 }, (_, i) => <circle key={i} cx={40 + rnd() * 1120} cy={330 + rnd() * 320} r={5 + rnd() * 10} fill={rnd() > 0.7 ? p.accent : p.primary} opacity=".75" />)}
          </g>
        )}

        {kind === "beacon" && (
          <g>
            <g style={{ transformOrigin: "900px 150px", animation: "beam 14s linear infinite" }}><polygon points="900,150 1900,20 1900,280" fill={`url(#beam${id})`} opacity=".7" /></g>
            <polygon points="860,640 940,640 925,170 875,170" fill={dark} stroke={p.primary} strokeOpacity=".6" /><rect x="868" y="120" width="64" height="52" fill={p.accent} style={{ filter: `drop-shadow(0 0 20px ${p.accent})` }} /><polygon points="860,120 940,120 900,82" fill={dark} />
            {Array.from({ length: 5 }, (_, i) => <rect key={i} x={872 + i * 0.6} y={210 + i * 86} width={56 - i * 2} height="10" fill={p.primary} opacity=".35" />)}
            <path d={`M-20 ${H - 60} Q 200 ${H - 120} 400 ${H - 70} T 800 ${H - 80} T ${W + 20} ${H - 60} V${H} H-20z`} fill={mix(p.bg, "#000", 0.4)} />
            {[130, 300, 1060].map((x, i) => <polygon key={i} points={`${x},${H} ${x + 50},${H - 90 - i * 20} ${x + 100},${H}`} fill={dark} />)}
          </g>
        )}

        {kind === "seam" && (
          <g>
            <g opacity=".85">{Array.from({ length: 70 }, (_, i) => <circle key={i} cx={rnd() * W} cy={rnd() * H} r={rnd() * 1.6 + 0.3} fill={p.ink} opacity={0.2 + rnd() * 0.7} />)}</g>
            {[260, 200, 150, 100, 60].map((ry, i) => <ellipse key={i} cx="600" cy="330" rx={ry * 0.46} ry={ry * 1.5} fill="none" stroke={i % 2 ? "#9b8ad6" : p.accent} strokeWidth={i === 4 ? 4 : 1.5} strokeOpacity={0.9 - i * 0.12} style={{ transformOrigin: "600px 330px", animation: `breathe ${3 + i}s ease-in-out infinite`, filter: `drop-shadow(0 0 ${12 - i * 2}px #9b8ad6)` }} />)}
            <rect x="590" y="0" width="20" height={H} fill="#d8c8ff" opacity=".18" />
            <ellipse cx="600" cy="660" rx="420" ry="46" fill="#9b8ad6" opacity=".12" />
          </g>
        )}
        <rect y={H * 0.62} width={W} height={H * 0.38} fill={alpha(p.primary, 0.05)} />
      </svg>
      <ParticleField seed={seed + "fx"} kind={fx.kind} count={fx.count} size={fx.size} color={alpha(p.accent, 0.95)} />
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(ellipse at 50% 45%, transparent 35%, ${alpha(p.bg, 0.85)} 100%)` }} />
    </div>
  );
}
