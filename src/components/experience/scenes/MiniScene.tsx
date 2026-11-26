import type { ReactNode } from "react";
import type { SceneProps } from "../SceneObject";

type Spot = [number, number];
/** Per-location apparatus. Each is drawn differently, and the reward appears only after the apparatus responds. */
const APPARATUS: Record<string, (x: number, y: number, solved: boolean, a: string) => ReactNode> = {
  "observatory-09": (x, y, s, a) => <g><circle cx={x} cy={y} r="56" fill="none" stroke={a} strokeWidth="4" /><circle cx={x} cy={y} r="38" fill="none" stroke={a} strokeOpacity=".5" />{Array.from({ length: 12 }, (_, i) => <line key={i} x1={x} y1={y - 56} x2={x} y2={y - 46} stroke={a} transform={`rotate(${i * 30} ${x} ${y})`} />)}<rect x={x - 6} y={y - 120} width="12" height="130" fill="#1a1a30" stroke={a} transform={`rotate(${s ? 37 : -20} ${x} ${y})`} className="exp-t" /></g>,
  "silent-market": (x, y, s, a) => <g>{[0, 1, 2, 3].map((i) => <rect key={i} x={x - 70 + i * 36} y={y - 36} width="26" height="72" rx="10" fill="#1a1a30" stroke={a} />)}<circle cx={x} cy={y - 56} r={s ? 14 : 8} fill={a} className="exp-t" /></g>,
  "underground-archive": (x, y, s, a) => <g>{[0, 1, 2, 3].map((i) => <rect key={i} className="exp-t" x={x - 70} y={y - 56 + i * 30} width="140" height="24" fill="#16162c" stroke={a} transform={`translate(${s ? 0 : i % 2 ? 22 : -18} 0)`} />)}</g>,
  "solar-gardens": (x, y, s, a) => <g>{[0, 1, 2].map((i) => <g key={i}><rect x={x - 90 + i * 60} y={y - 10 + i * 18} width="52" height="36" fill="#1c3a1c" stroke={a} /><rect className="exp-t" x={x - 90 + i * 60} y={y + 20 + i * 18} width="52" height="4" fill="#4fc3d8" opacity={s ? 1 : 0.15} /></g>)}</g>,
  "root-cathedral": (x, y, s, a) => <g>{[0, 1, 2].map((i) => <g key={i}><rect x={x - 84 + i * 62} y={y - 50} width="46" height="80" rx="23" fill="#1d1230" stroke={a} /><rect className="exp-t" x={x - 84 + i * 62} y={y - 50} width="46" height="80" rx="23" fill={["#ffb347", "#7fcf6a", "#a98bf0"][i]} opacity={s ? 0.7 : 0.12} /></g>)}</g>,
  "forgotten-library": (x, y, s, a) => <g><circle cx={x} cy={y} r="52" fill="#1a1a1a" stroke={a} strokeWidth="5" /><line x1={x} y1={y} x2={x} y2={y - 44} stroke="#ff5a5a" strokeWidth="4" strokeLinecap="round" transform={`rotate(${s ? 317 : 40} ${x} ${y})`} className="exp-t" style={{ transformBox: "fill-box" }} /><circle cx={x} cy={y} r="5" fill="#ddd" /></g>,
  "submerged-transit-hub": (x, y, s, a) => <g>{[0, 1, 2].map((i) => <g key={i}><rect x={x - 90 + i * 62} y={y - 40} width="42" height="80" fill="#0d2230" stroke={a} /><rect className="exp-t" x={x - 82 + i * 62} y={y - 30} width="26" height="10" fill={s ? "#5dffa0" : "#3a1020"} /></g>)}</g>,
  "flooded-observatory": (x, y, s, a) => <g><rect x={x - 92} y={y - 52} width="184" height="104" fill="#071826" stroke={a} />{[[-50, -20], [10, -30], [50, 14], [-20, 24]].map(([dx, dy], i) => <circle key={i} cx={x + dx} cy={y + dy} r="6" fill={s ? "#ffd27a" : a} className="exp-t" />)}</g>,
  "lighthouse-below": (x, y, s, a) => <g><polygon points={`${x - 26},${y + 70} ${x + 26},${y + 70} ${x + 16},${y - 40} ${x - 16},${y - 40}`} fill="#101a24" stroke={a} /><circle cx={x} cy={y - 56} r="22" fill={a} opacity=".85" /><polygon className="exp-t" points={`${x},${y - 56} ${x + 220},${s ? y + 210 : y - 130} ${x + 240},${s ? y + 160 : y - 90}`} fill={a} opacity=".28" /></g>,
};

// Silhouettes behind the apparatus share its anchor and leave the hit target unobstructed.
const FOUNDATIONS: Record<string, string> = {
  "observatory-09": "M-124 102v-15h37l17-18 53-39h34l54 39 17 18h36v15Z",
  "silent-market": "M-138 100v-8h11V-71l-13-3 16-17h248l16 17-13 3V92h11v8h-30V-67H-108v167Z",
  "underground-archive": "M-128 100V-93h256v193h-18V-76h-220v176Z",
  "solar-gardens": "M-139 54l200 20 75-19v13L61 92l-200-23Zm9 19 12 24 174 18 68-19 8-23-75 24Z",
  "root-cathedral": "M-134 99q36-84 9-141 40 34 31 84 18-34 18-60 24 57-19 117Zm264 0q-33-74-12-142-37 50-28 88-26-32-23-63-23 72 22 117Z",
  "forgotten-library": "M-125 104V78l19-6 22-116 12-3-15 123 87 15 88-15-17-124 14 4 19 112 21 9v27L0 92Z",
  "submerged-transit-hub": "M-135 94l44-37 194-2 33 30-218-8Zm2 13 49-21 213 8v7l-213-4-49 19Z",
  "flooded-observatory": "M-116 102v-8l37-12 13-31h15l-9 40H60l-11-40h16l14 31 36 12v8Z",
  "lighthouse-below": "M-148 105l26-21 46 3 22-14 28-3 9-13 56 10 24 18 37-4 47 24Z",
};

export function MiniScene(p: SceneProps & { location: string; spots: [Spot, Spot, Spot] }) {
  const O = p.objects.Object;
  const solved = p.flags.has("solved"), reveal = p.stage === "reveal" || p.stage === "complete";
  const [f, c, r] = p.spots.map(([px, py]) => [(px / 100) * 1200, (py / 100) * 700] as Spot);
  const draw = APPARATUS[p.location];
  return (
    <g>
      <path aria-hidden="true" pointerEvents="none" transform={`translate(${f[0]} ${f[1]})`} d={FOUNDATIONS[p.location]} fill="#15242a" stroke={p.accent} strokeOpacity=".38" strokeWidth="2" />
      <g className="exp-t" opacity={solved ? 0.35 : 0}><ellipse cx={f[0]} cy={f[1]} rx="320" ry="220" fill={p.accent} opacity=".25" /></g>
      {O({ id: "focus", x: f[0] - 100, y: f[1] - 90, w: 200, h: 180, children: draw?.(f[0], f[1], solved, p.accent) })}
      {O({ id: "clue", x: c[0] - 40, y: c[1] - 34, w: 80, h: 68, children: <g><rect x={c[0] - 36} y={c[1] - 30} width="72" height="60" fill="#232030" stroke={p.accent} strokeOpacity=".7" /><path d={`M${c[0] - 24} ${c[1] - 12} H${c[0] + 24} M${c[0] - 24} ${c[1] + 2} H${c[0] + 14} M${c[0] - 24} ${c[1] + 16} H${c[0] + 20}`} stroke="#e8dcc0" strokeWidth="2" /></g> })}
      {(reveal) && O({ id: "reward", x: r[0] - 32, y: r[1] - 32, w: 64, h: 64, children: <g className="exp-anim" style={{ animation: "breathe 2.4s infinite" }}><circle cx={r[0]} cy={r[1]} r="28" fill={p.accent} opacity=".25" /><circle cx={r[0]} cy={r[1]} r="12" fill={p.accent} style={{ filter: `drop-shadow(0 0 14px ${p.accent})` }} /></g> })}
    </g>
  );
}
