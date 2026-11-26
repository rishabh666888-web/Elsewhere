import { useId } from "react";
import type { WorldPalette } from "@/db/schema";
import { ATMOSPHERE_FX } from "@/lib/realities";
import { mix, alpha } from "@/lib/color";
import { rd, rngFor } from "@/lib/rng";
import { ParticleField } from "@/components/fx/ParticleField";
import { QualityScope } from "@/components/performance-v2/QualityScope";

export type SceneTheme = "skyline" | "ruins" | "dunes" | "orbital" | "depths";
type Props = { theme: string; atmosphere: string; palette: WorldPalette; seed: string; className?: string; particles?: boolean; detail?: "full" | "card" };

const W = 1200, H = 700;

function Skyline({ p, seed, base, n, minH, maxH, color, lit, key2 }: { p: WorldPalette; seed: string; base: number; n: number; minH: number; maxH: number; color: string; lit: boolean; key2: string }) {
  const rnd = rngFor(seed + key2);
  let x = -20;
  const out: React.ReactNode[] = [];
  for (let i = 0; i < n && x < W + 40; i++) {
    const w = 34 + rnd() * 70, h = minH + rnd() * (maxH - minH);
    out.push(<rect key={`b${i}`} x={x} y={base - h} width={w} height={h + 2} fill={color} />);
    if (rnd() > 0.7) out.push(<rect key={`t${i}`} x={x + w * 0.3} y={base - h - 14 - rnd() * 30} width={w * 0.4} height={40} fill={color} />);
    if (rnd() > 0.75) out.push(<line key={`a${i}`} x1={x + w / 2} y1={base - h} x2={x + w / 2} y2={base - h - 36 - rnd() * 30} stroke={color} strokeWidth="2" />);
    if (lit) {
      const cols = Math.floor(w / 12), rows = Math.floor(h / 18);
      for (let cx = 0; cx < cols; cx++) for (let ry = 0; ry < rows; ry++) {
        if (rnd() > 0.82) out.push(<rect key={`w${i}-${cx}-${ry}`} x={x + 5 + cx * 12} y={base - h + 8 + ry * 18} width="5" height="7" fill={rnd() > 0.5 ? p.accent : p.primary} opacity={0.5 + rnd() * 0.5} />);
      }
      if (rnd() > 0.82) {
        // neon sign: a static soft halo under a flickering core (an animated drop-shadow filter repaints the whole SVG every frame)
        const sy = base - h * (0.3 + rnd() * 0.5), dur = 3 + rnd() * 5;
        out.push(<rect key={`sg${i}`} x={x + 1} y={sy - 3} width={w - 2} height="11" fill={p.accent} opacity=".16" />);
        out.push(<rect key={`s${i}`} x={x + 4} y={sy} width={w - 8} height="5" fill={p.accent} opacity=".9" style={{ animation: `flicker ${dur}s infinite` }} />);
      }
    }
    x += w + 2 + rnd() * 10;
  }
  return <>{out}</>;
}

function Ruins({ p, seed, base, n, minH, maxH, color, key2 }: { p: WorldPalette; seed: string; base: number; n: number; minH: number; maxH: number; color: string; key2: string }) {
  const rnd = rngFor(seed + key2);
  let x = -10;
  const out: React.ReactNode[] = [];
  for (let i = 0; i < n && x < W + 40; i++) {
    const w = 46 + rnd() * 80, h = minH + rnd() * (maxH - minH);
    const jag = Array.from({ length: 5 }, (_, j) => `${x + (w * (j + 1)) / 5},${base - h * (0.7 + rnd() * 0.3)}`).join(" ");
    out.push(<polygon key={i} points={`${x},${base} ${x},${base - h * 0.9} ${jag} ${x + w},${base}`} fill={color} />);
    if (rnd() > 0.5) out.push(<path key={`ar${i}`} d={`M${x + w * 0.25} ${base} v-${h * 0.25} a${w * 0.25} ${w * 0.25} 0 0 1 ${w * 0.5} 0 v${h * 0.25}z`} fill={p.bg} opacity=".55" />);
    for (let v = 0; v < 3; v++) if (rnd() > 0.35) out.push(<circle key={`v${i}${v}`} cx={x + rnd() * w} cy={base - h * (0.55 + rnd() * 0.45)} r={6 + rnd() * 16} fill={p.primary} opacity={0.35 + rnd() * 0.4} />);
    x += w - 8 + rnd() * 14;
  }
  return <>{out}</>;
}

function Dunes({ p, seed, base, amp, color, key2 }: { p: WorldPalette; seed: string; base: number; amp: number; color: string; key2: string }) {
  const rnd = rngFor(seed + key2);
  let d = `M-20 ${H} L-20 ${base}`;
  for (let x = -20; x < W + 120; x += 220) d += ` C ${x + 70} ${base - amp * (0.5 + rnd())}, ${x + 150} ${base - amp * (0.4 + rnd())}, ${x + 220} ${base + (rnd() - 0.5) * amp * 0.5}`;
  d += ` L${W + 120} ${H}z`;
  return <path d={d} fill={color} />;
}

export function WorldScene({ theme, atmosphere, palette: p, seed, className = "", particles = true, detail = "full" }: Props) {
  const id = useId().replace(/:/g, "");
  const fx = ATMOSPHERE_FX[atmosphere] ?? ATMOSPHERE_FX.SPECTRAL;
  const far = mix(p.bg, p.surface, 0.55), mid = mix(p.bg, p.surface, 0.9), near = mix(p.bg, "#000000", 0.35);
  const t = (["skyline", "ruins", "dunes", "orbital", "depths"].includes(theme) ? theme : "skyline") as SceneTheme;
  const rnd = rngFor(seed + "sky");
  const depth = (n: number) => ({ transform: `translate3d(calc(var(--px, 0) * ${n}px), calc(var(--py, 0) * ${n * 0.4}px), 0)` });

  return (
    <QualityScope className={`relative overflow-hidden ${className}`} style={{ background: p.bg }}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full" aria-hidden focusable="false">
        <defs>
          <linearGradient id={`sky${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={mix(p.bg, "#000", 0.25)} /><stop offset=".55" stopColor={mix(p.bg, p.surface, 0.8)} /><stop offset="1" stopColor={mix(p.surface, p.primary, 0.25)} />
          </linearGradient>
          <radialGradient id={`halo${id}`}><stop offset="0" stopColor={p.accent} stopOpacity=".85" /><stop offset=".35" stopColor={p.accent} stopOpacity=".18" /><stop offset="1" stopColor={p.accent} stopOpacity="0" /></radialGradient>
          <linearGradient id={`shaft${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={p.accent} stopOpacity=".38" /><stop offset="1" stopColor={p.accent} stopOpacity="0" /></linearGradient>
          <linearGradient id={`fog${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={p.primary} stopOpacity="0" /><stop offset="1" stopColor={p.primary} stopOpacity=".28" /></linearGradient>
        </defs>
        <rect width={W} height={H} fill={`url(#sky${id})`} />

        {/* celestial body */}
        <g style={depth(-6)}>
          {t === "skyline" && <g><circle cx={W * 0.68} cy={190} r="210" fill={`url(#halo${id})`} /><circle cx={W * 0.68} cy={190} r="64" fill={p.bg} stroke={p.accent} strokeWidth="2" /></g>}
          {t === "ruins" && <g><circle cx={W * 0.25} cy={170} r="260" fill={`url(#halo${id})`} /><circle cx={W * 0.25} cy={170} r="52" fill={p.accent} />{Array.from({ length: 14 }, (_, i) => <line key={i} x1={W * 0.25} y1={170} x2={rd(W * 0.25 + Math.cos(i * 0.45) * 420)} y2={rd(170 + Math.sin(i * 0.45) * 420)} stroke={p.accent} strokeOpacity=".07" strokeWidth="22" />)}</g>}
          {t === "dunes" && <g><circle cx={W * 0.72} cy={160} r="190" fill={`url(#halo${id})`} /><circle cx={W * 0.72} cy={160} r="56" fill={p.ink} opacity=".92" /><circle cx={W * 0.55} cy={230} r="24" fill={p.accent} opacity=".7" /></g>}
          {t === "orbital" && <g><circle cx={W * 0.7} cy={210} r="120" fill={mix(p.surface, p.primary, 0.5)} /><ellipse cx={W * 0.7} cy={210} rx="230" ry="38" fill="none" stroke={p.accent} strokeWidth="5" opacity=".7" transform={`rotate(-14 ${W * 0.7} 210)`} /><circle cx={W * 0.7} cy={210} r="120" fill={`url(#halo${id})`} opacity=".35" /></g>}
          {t === "depths" && <g>{Array.from({ length: 7 }, (_, i) => { const x = 120 + i * 170 + rnd() * 40; return <polygon key={i} points={`${x},0 ${x + 70},0 ${x + 240},${H} ${x - 90},${H}`} fill={`url(#shaft${id})`} opacity={0.5 + (i % 3) * 0.15} />; })}</g>}
        </g>

        {(t === "orbital" || t === "skyline" || t === "ruins") && (
          <g opacity=".8">{Array.from({ length: detail === "card" ? 30 : 60 }, (_, i) => <circle key={i} cx={rnd() * W} cy={rnd() * H * 0.55} r={rnd() * 1.4 + 0.3} fill={p.ink} opacity={0.2 + rnd() * 0.6} />)}</g>
        )}

        {/* far → near silhouettes */}
        <g style={depth(8)}>
          {t === "skyline" && <Skyline p={p} seed={seed} base={500} n={30} minH={120} maxH={330} color={far} lit={false} key2="far" />}
          {t === "ruins" && <Ruins p={p} seed={seed} base={500} n={22} minH={140} maxH={340} color={far} key2="far" />}
          {t === "dunes" && <Dunes p={p} seed={seed} base={430} amp={90} color={far} key2="d1" />}
          {t === "orbital" && <g><path d={`M-40 460 Q ${W / 2} 250 ${W + 40} 460`} fill="none" stroke={far} strokeWidth="34" /><path d={`M-40 500 Q ${W / 2} 290 ${W + 40} 500`} fill="none" stroke={mix(far, p.primary, 0.3)} strokeWidth="6" /></g>}
          {t === "depths" && <Ruins p={p} seed={seed} base={540} n={18} minH={120} maxH={260} color={far} key2="far" />}
        </g>
        <g style={depth(18)}>
          {t === "skyline" && <Skyline p={p} seed={seed} base={560} n={22} minH={160} maxH={420} color={mid} lit key2="mid" />}
          {t === "ruins" && <Ruins p={p} seed={seed} base={580} n={16} minH={160} maxH={400} color={mid} key2="mid" />}
          {t === "dunes" && <Dunes p={p} seed={seed} base={520} amp={120} color={mid} key2="d2" />}
          {t === "orbital" && <g>{Array.from({ length: 5 }, (_, i) => { const x = 140 + i * 230 + rnd() * 40; const y = rd(330 + Math.sin(i) * 40); return <g key={i}><line x1={x} y1={y} x2={x} y2={y - 200} stroke={mid} strokeWidth="2" /><rect x={x - 38} y={y} width="76" height="34" fill={mid} /><circle cx={x} cy={y + 17} r="10" fill={p.accent} opacity=".85" style={{ animation: `breathe ${3 + i}s infinite` }} /></g>; })}</g>}
          {t === "depths" && <g>{Array.from({ length: 4 }, (_, i) => { const x = 160 + i * 300 + rnd() * 50; return <g key={i}><path d={`M${x - 70} 600 a70 70 0 0 1 140 0z`} fill={mid} /><path d={`M${x - 70} 600 a70 70 0 0 1 140 0z`} fill="none" stroke={p.primary} strokeOpacity=".6" /><circle cx={x} cy={575} r="8" fill={p.accent} style={{ animation: `breathe ${2.5 + i}s infinite` }} /></g>; })}</g>}
        </g>
        <rect y={H * 0.55} width={W} height={H * 0.45} fill={`url(#fog${id})`} />
        <g style={depth(34)}>
          {t === "skyline" && <Skyline p={p} seed={seed} base={700} n={14} minH={140} maxH={300} color={near} lit key2="near" />}
          {t === "ruins" && <Ruins p={p} seed={seed} base={700} n={10} minH={120} maxH={260} color={near} key2="near" />}
          {t === "dunes" && <Dunes p={p} seed={seed} base={610} amp={150} color={near} key2="d3" />}
          {t === "orbital" && <path d={`M-40 ${H} L-40 640 Q ${W / 2} 560 ${W + 40} 640 L${W + 40} ${H}z`} fill={near} />}
          {t === "depths" && <Dunes p={p} seed={seed} base={640} amp={70} color={near} key2="sea" />}
        </g>
      </svg>
      {particles && <ParticleField seed={seed} kind={fx.kind} count={detail === "card" ? Math.round(fx.count / 2) : fx.count} size={fx.size} color={alpha(p.accent, 0.95)} />}
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(ellipse at 50% 40%, transparent 40%, ${alpha(p.bg, 0.8)} 100%)` }} />
    </QualityScope>
  );
}
