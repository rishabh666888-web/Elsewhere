import { useId } from "react";

export type GlyphKind = "ticket" | "clock" | "recording" | "reel" | "keystone" | "vial" | "specimen" | "compass" | "ledger" | "seed" | "cylinder" | "lens" | "token" | "chart" | "core";

const BRASS = ["#f3dba0", "#d8b879", "#8a6a33"];

/** Original layered-SVG illustrations for every artifact. `tone` and `accent` are the owning world's colours. */
export function ArtifactGlyph({ kind, tone = "#7fe7eb", accent = "#d8b879", className = "", locked = false }: { kind: string; tone?: string; accent?: string; className?: string; locked?: boolean }) {
  const uid = useId().replace(/:/g, "");
  const g = (n: string) => `${n}${uid}`;
  const k = kind as GlyphKind;
  return (
    <svg viewBox="0 0 200 200" className={className} role="img" aria-hidden={locked ? true : undefined} style={locked ? { filter: "brightness(0) opacity(.28)" } : undefined}>
      <defs>
        <linearGradient id={g("brass")} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={BRASS[0]} /><stop offset=".5" stopColor={BRASS[1]} /><stop offset="1" stopColor={BRASS[2]} /></linearGradient>
        <radialGradient id={g("glow")}><stop offset="0" stopColor={tone} stopOpacity=".95" /><stop offset="1" stopColor={tone} stopOpacity="0" /></radialGradient>
        <linearGradient id={g("liq")} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={accent} /><stop offset="1" stopColor={tone} /></linearGradient>
        <linearGradient id={g("paper")} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f1ede3" /><stop offset="1" stopColor="#b9b19c" /></linearGradient>
        <filter id={g("soft")} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3" /></filter>
      </defs>
      <ellipse cx="100" cy="176" rx="58" ry="7" fill="#000" opacity=".35" filter={`url(#${g("soft")})`} />
      <circle cx="100" cy="100" r="86" fill={`url(#${g("glow")})`} opacity=".18" />
      {k === "ticket" && (
        <g transform="rotate(-12 100 100)">
          <path d="M28 66h144v22a9 9 0 0 0 0 24v22H28v-22a9 9 0 0 0 0-24z" fill={`url(#${g("paper")})`} stroke={BRASS[1]} strokeWidth="1.5" />
          <line x1="132" y1="68" x2="132" y2="134" stroke="#6b6552" strokeDasharray="3 4" />
          {[0, 1, 2].map((i) => <rect key={i} x="44" y={80 + i * 14} width={72 - i * 14} height="5" fill="#2a2a2a" opacity=".7" />)}
          <circle cx="152" cy="100" r="15" fill="none" stroke={accent} strokeWidth="2" /><text x="152" y="104" textAnchor="middle" fontSize="9" fontFamily="monospace" fill="#8a2d2d">03:17</text>
        </g>
      )}
      {k === "clock" && (
        <g>
          <circle cx="100" cy="100" r="62" fill={`url(#${g("brass")})`} /><circle cx="100" cy="100" r="54" fill="#12182a" stroke="#000" strokeOpacity=".4" />
          {Array.from({ length: 12 }, (_, i) => <line key={i} x1="100" y1="52" x2="100" y2={i % 3 ? 58 : 62} stroke="#f1ede3" strokeWidth={i % 3 ? 1.5 : 2.5} transform={`rotate(${i * 30} 100 100)`} />)}
          <line x1="100" y1="100" x2="100" y2="66" stroke={accent} strokeWidth="4" strokeLinecap="round" transform="rotate(95 100 100)" />
          <line x1="100" y1="100" x2="100" y2="58" stroke="#f1ede3" strokeWidth="2.5" strokeLinecap="round" transform="rotate(-98 100 100)" />
          <path d="M150 76a58 58 0 0 0-28-24" fill="none" stroke={tone} strokeWidth="2" strokeDasharray="3 4" /><path d="M122 52l-1 9 8-4z" fill={tone} /><circle cx="100" cy="100" r="4" fill={BRASS[1]} />
        </g>
      )}
      {k === "recording" && (
        <g>
          <rect x="44" y="70" width="112" height="60" rx="6" fill={`url(#${g("brass")})`} />
          {Array.from({ length: 16 }, (_, i) => <line key={i} x1={52 + i * 6.6} y1="72" x2={52 + i * 6.6} y2="128" stroke="#000" strokeOpacity=".28" />)}
          <ellipse cx="156" cy="100" rx="9" ry="30" fill="#5a4421" /><ellipse cx="44" cy="100" rx="9" ry="30" fill={BRASS[0]} />
          <path d="M30 150q15-34 30 0t30 0 30 0 30 0 30 0" fill="none" stroke={tone} strokeWidth="2.5" />
        </g>
      )}
      {k === "reel" && (
        <g>
          <circle cx="100" cy="100" r="64" fill="#1a1d28" stroke={BRASS[1]} strokeWidth="3" />
          {[0, 60, 120, 180, 240, 300].map((a) => <circle key={a} cx={Math.round((100 + 36 * Math.cos((a * Math.PI) / 180)) * 100) / 100} cy={Math.round((100 + 36 * Math.sin((a * Math.PI) / 180)) * 100) / 100} r="13" fill="#080b12" stroke={BRASS[1]} />)}
          <circle cx="100" cy="100" r="10" fill={`url(#${g("brass")})`} /><path d="M164 100q0 40 -40 52h-60" fill="none" stroke={accent} strokeWidth="7" opacity=".9" />
          {Array.from({ length: 6 }, (_, i) => <rect key={i} x={130 + i * 1.5} y={140 + i * 2} width="4" height="4" fill="#080b12" />)}
        </g>
      )}
      {k === "keystone" && (
        <g transform="rotate(-35 100 100)">
          <circle cx="60" cy="100" r="26" fill="none" stroke={`url(#${g("brass")})`} strokeWidth="12" /><circle cx="60" cy="100" r="8" fill={tone} opacity=".8" />
          <rect x="84" y="94" width="92" height="12" fill={`url(#${g("brass")})`} />
          {[0, 1, 2].map((i) => <rect key={i} x={146 + i * 9} y="106" width="6" height={10 + i * 4} fill={`url(#${g("brass")})`} />)}
        </g>
      )}
      {k === "vial" && (
        <g>
          <path d="M82 40h36v22l24 52a30 30 0 0 1-28 42h-28a30 30 0 0 1-28-42l24-52z" fill="#dff7ff" fillOpacity=".12" stroke="#dff7ff" strokeOpacity=".65" strokeWidth="2" />
          <path d="M70 112q30-12 60 0l12 6a30 30 0 0 1-28 38h-28a30 30 0 0 1-28-38z" fill={`url(#${g("liq")})`} opacity=".95" />
          <rect x="86" y="30" width="28" height="14" fill="#7a5a2a" /><circle cx="100" cy="128" r="22" fill={`url(#${g("glow")})`} />
          {[[88, 120], [110, 134], [98, 142]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.5" fill="#fff" opacity=".8" />)}
        </g>
      )}
      {k === "specimen" && (
        <g>
          <path d="M100 168C96 130 104 96 100 36" fill="none" stroke="#4d7a3a" strokeWidth="3.5" strokeLinecap="round" />
          {Array.from({ length: 11 }, (_, i) => { const y = 48 + i * 11; const s = 10 + (i < 6 ? i * 4 : (11 - i) * 5); return (
            <g key={i}><path d={`M${100 + (i % 2 ? 1 : -1) * 2} ${y} q${s} -8 ${s + 14} 4`} fill="none" stroke="#6fae52" strokeWidth="3" strokeLinecap="round" /><path d={`M${100 + (i % 2 ? 1 : -1) * 2} ${y} q${-s} -8 ${-s - 14} 4`} fill="none" stroke="#6fae52" strokeWidth="3" strokeLinecap="round" />
              <circle cx={100 + s + 10} cy={y + 2} r="3" fill={accent} filter={`url(#${g("soft")})`} /><circle cx={100 - s - 10} cy={y + 2} r="3" fill={accent} filter={`url(#${g("soft")})`} /></g>); })}
        </g>
      )}
      {k === "compass" && (
        <g>
          <circle cx="100" cy="100" r="66" fill={`url(#${g("brass")})`} /><circle cx="100" cy="100" r="56" fill="#0f1624" />
          {Array.from({ length: 36 }, (_, i) => <line key={i} x1="100" y1="46" x2="100" y2={i % 9 ? 51 : 56} stroke="#f1ede3" strokeOpacity=".7" transform={`rotate(${i * 10} 100 100)`} />)}
          <g transform="rotate(317 100 100)"><path d="M100 48l9 52h-18z" fill={accent} /><path d="M100 152l9-52h-18z" fill="#cfd6e4" opacity=".85" /></g>
          <circle cx="100" cy="100" r="5" fill={BRASS[1]} /><path d="M70 62l30 40 26 18" stroke="#fff" strokeOpacity=".35" fill="none" />
        </g>
      )}
      {k === "ledger" && (
        <g>
          <rect x="46" y="40" width="108" height="124" fill="#3b2d1d" /><rect x="54" y="46" width="94" height="112" fill={`url(#${g("paper")})`} />
          {Array.from({ length: 9 }, (_, i) => <line key={i} x1="64" y1={62 + i * 10} x2={138 - (i % 3) * 8} y2={62 + i * 10} stroke="#6b6552" />)}
          <path d="M46 150c14-4 22 8 40 2s26 6 44 2 22 6 24 6" fill="none" stroke="#6fae52" strokeWidth="4" /><path d="M72 154q-6-14 4-22M110 156q-4-16 8-26" fill="none" stroke="#6fae52" strokeWidth="2.5" />
          <circle cx="76" cy="132" r="4" fill={accent} />
        </g>
      )}
      {k === "seed" && (
        <g>
          <path d="M100 50c28 20 40 56 18 86-6 8-30 8-36 0-22-30-10-66 18-86z" fill={`url(#${g("brass")})`} transform="rotate(14 100 100)" />
          <path d="M92 66c8 10 12 30 8 56" stroke="#3b2d1d" strokeOpacity=".5" fill="none" strokeWidth="2" /><path d="M100 50c-4-16 0-28 18-34M104 38c8-4 16 0 20 8" stroke="#6fae52" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <circle cx="132" cy="132" r="4" fill={accent} opacity=".7" />
        </g>
      )}
      {k === "cylinder" && (
        <g>
          <rect x="68" y="34" width="64" height="132" rx="10" fill={`url(#${g("brass")})`} /><rect x="76" y="42" width="48" height="116" rx="6" fill="#0e1b27" />
          {[0, 1, 2, 3].map((i) => <circle key={i} cx={i % 2 ? 72 : 128} cy={52 + i * 30} r="2.5" fill="#3b2d1d" />)}
          {[0, 1, 2].map((i) => <path key={i} d={`M82 ${88 + i * 8}q9 -${10 + i * 5} 18 0t18 0`} fill="none" stroke={tone} strokeWidth="2.2" opacity={1 - i * 0.25} />)}
          <circle cx="100" cy="64" r="8" fill={`url(#${g("glow")})`} />
        </g>
      )}
      {k === "lens" && (
        <g>
          <circle cx="100" cy="100" r="64" fill="#cfeef2" fillOpacity=".14" stroke={BRASS[1]} strokeWidth="6" />
          {[48, 38, 28, 18, 8].map((r, i) => <circle key={r} cx="100" cy="100" r={r} fill="none" stroke="#dff7ff" strokeOpacity={0.8 - i * 0.12} strokeWidth="3" />)}
          <path d="M164 100h30M162 78l28-14M162 122l28 14" stroke={accent} strokeWidth="2" opacity=".85" /><circle cx="100" cy="100" r="22" fill={`url(#${g("glow")})`} />
        </g>
      )}
      {k === "token" && (
        <g>
          <circle cx="100" cy="100" r="58" fill={`url(#${g("brass")})`} /><circle cx="100" cy="100" r="48" fill="none" stroke="#3b2d1d" strokeOpacity=".5" strokeWidth="2" />
          <rect x="88" y="88" width="24" height="24" fill="#080b12" /><text x="100" y="146" textAnchor="middle" fontFamily="monospace" fontSize="13" fill="#3b2d1d">03·17</text>
          <text x="100" y="62" textAnchor="middle" fontFamily="serif" fontSize="12" fill="#3b2d1d">MERIDIAN</text>
        </g>
      )}
      {k === "chart" && (
        <g>
          <circle cx="100" cy="100" r="68" fill="#0b1426" stroke={BRASS[1]} strokeWidth="3" /><circle cx="100" cy="100" r="48" fill="none" stroke="#f1ede3" strokeOpacity=".2" /><circle cx="100" cy="100" r="28" fill="none" stroke="#f1ede3" strokeOpacity=".2" />
          {[[60, 70], [84, 52], [112, 66], [140, 58], [128, 98], [70, 112], [96, 140], [136, 132]].map(([x, y], i, a) => <g key={i}>{i > 0 && i !== 4 && <line x1={a[i - 1][0]} y1={a[i - 1][1]} x2={x} y2={y} stroke={tone} strokeOpacity=".5" />}<circle cx={x} cy={y} r="2.8" fill="#f1ede3" /></g>)}
          <circle cx="128" cy="98" r="9" fill="none" stroke="#ff4d5a" strokeWidth="2" />
        </g>
      )}
      {k === "core" && (
        <g>
          {[62, 48, 34].map((r, i) => <circle key={r} cx="100" cy="100" r={r} fill="none" stroke={`url(#${g("brass")})`} strokeWidth={i === 0 ? 7 : 4} strokeDasharray={i === 1 ? "10 6" : undefined} style={{ transformOrigin: "100px 100px", animation: `${i % 2 ? "spin" : "spin-r"} ${14 + i * 8}s linear infinite` }} />)}
          {Array.from({ length: 24 }, (_, i) => <line key={i} x1="100" y1="30" x2="100" y2="38" stroke="#f1ede3" strokeOpacity=".7" transform={`rotate(${i * 15} 100 100)`} />)}
          <circle cx="100" cy="100" r="20" fill={`url(#${g("glow")})`} /><circle cx="100" cy="100" r="7" fill="#fff" />
        </g>
      )}
    </svg>
  );
}
