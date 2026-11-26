import type { SceneProps } from "../SceneObject";

export function VerdantGreenhouse(p: SceneProps) {
  const O = p.objects.Object;
  const water = p.flags.has("water-restored"), bloom = p.flags.has("bloomed"), handle = p.flags.has("handle-fitted") || water;
  const A = p.accent, g = "#7fcf6a";
  const m = (id: string, fallback: number) => (p.preview[id] ?? fallback);
  const ok = p.feedback?.actionId === "tune-mirrors" ? p.feedback.perSlot ?? [] : [];
  const mirrors: [number, number, string][] = [[300, 130, "m1"], [600, 100, "m2"], [900, 130, "m3"]];
  const lit = bloom ? 3 : Math.min(ok.findIndex((s) => s !== "ok") === -1 ? ok.length : ok.findIndex((s) => s !== "ok"), 3);
  const fern = p.avail.has("take-specimen");
  return (
    <g>
      <g aria-hidden="true" pointerEvents="none">
        <defs>
          <linearGradient id="glass-ray" x1="0" y1="0" x2=".6" y2="1"><stop stopColor="#fff7b3" stopOpacity=".42" /><stop offset="1" stopColor="#f5eda6" stopOpacity="0" /></linearGradient>
          <g id="verdant-frond"><path d="M0 0Q26-75 12-145" fill="none" stroke="#89a56b" strokeWidth="3" />
            {[0,1,2,3,4].map(i=><path key={i} transform={`translate(${i<3?i*4:12} ${-i*23}) scale(${1-i*.12})`} d="M9-9Q-27-13-49-55Q-10-45 9-9ZM12-20Q24-56 53-71Q44-36 12-20Z" fill="#547456" stroke="#8ca570" strokeWidth="1.4" />)}
          </g>
        </defs>
        <path d="M620 0 850 0 470 650 20 650Z" fill="url(#glass-ray)" />
        {[0,1,2].map(i=><path key={i} transform={`translate(${i*94} ${i*42}) scale(${1-i*.16})`} d="M30 501V167Q100 25 600-35Q1100 25 1170 167V501M30 170Q134 37 600-17Q1066 37 1170 170" fill="none" stroke="#44645a" strokeWidth="5" />)}
        {[0,1,2,3,4,5].map(i=><g key={i} transform={`translate(${i%2 ? 1150-i*8 : 26+i*12} ${300+i*61}) rotate(${i%2 ? -40 : 40})`}><use href="#verdant-frond" /><use href="#verdant-frond" transform="rotate(37) scale(.66)" /></g>)}
        <path className="exp-t" opacity={water ? .85 : .15} d="M82 364Q430 309 600 320T1114 365" fill="none" stroke="#c1ead0" strokeWidth="4" strokeDasharray="2 9" />
      </g>
      <rect className="exp-t" width="1200" height="700" fill="#06110a" opacity={bloom ? 0 : 0.35} pointerEvents="none" />
      {/* canals */}
      {[0, 1].map((i) => <polygon key={i} points={`${140 + i * 20},${590 + i * 44} ${1060 - i * 20},${590 + i * 44} ${1090 - i * 20},${622 + i * 44} ${110 + i * 20},${622 + i * 44}`} fill="#1a1f12" stroke="#4d5a36" strokeWidth="2" />)}
      <g className="exp-t" opacity={water ? 1 : 0}>
        {[0, 1].map((i) => <polygon key={i} points={`${150 + i * 20},${596 + i * 44} ${1050 - i * 20},${596 + i * 44} ${1075 - i * 20},${618 + i * 44} ${125 + i * 20},${618 + i * 44}`} fill="#4fc3d8" opacity=".55" />)}
        {[0, 1].map((i) => <line key={i} className="exp-anim" x1="160" x2="1040" y1={607 + i * 44} y2={607 + i * 44} stroke="#d7fbff" strokeWidth="2" strokeDasharray="14 46" style={{ animation: "exp-flow 3s linear infinite" }} />)}
      </g>
      {O({ id: "canals", x: 110, y: 590, w: 980, h: 80, children: <rect x="110" y="590" width="980" height="80" fill="transparent" /> })}

      {O({ id: "pump", x: 90, y: 380, w: 170, h: 200, children: (
        <g><rect x="100" y="400" width="150" height="180" fill="#3a3a26" stroke="#8a7a3a" strokeWidth="3" /><circle cx="175" cy="470" r="38" fill="#1c1c12" stroke="#b79a45" strokeWidth="4" />
          <rect x="167" y="440" width="16" height="60" fill={handle ? "#d9b04a" : "#4a4228"} /><rect x="145" y="462" width="60" height="16" fill={handle ? "#d9b04a" : "#4a4228"} />
          <circle className="exp-t" cx="226" cy="420" r="7" fill={water ? "#5dffa0" : "#552"} /></g>) })}

      {O({ id: "junctions", x: 300, y: 500, w: 380, h: 78, children: (
        <g>{[0, 1, 2].map((i) => <g key={i}><rect x={330 + i * 130} y="530" width="40" height="46" fill="#3a3a26" stroke="#8a7a3a" strokeWidth="2" /><circle cx={350 + i * 130} cy="520" r="18" fill="none" stroke={water ? "#5dffa0" : "#b79a45"} strokeWidth="5" className="exp-t" /><text x={344 + i * 130} y="525" fontFamily="monospace" fontSize="14" fill="#f4f0dc">{i + 1}</text></g>)}</g>) })}

      {O({ id: "bench", x: 880, y: 430, w: 190, h: 110, children: (
        <g><rect x="880" y="470" width="190" height="14" fill="#6a4a2a" /><rect x="890" y="484" width="12" height="56" fill="#4a3220" /><rect x="1048" y="484" width="12" height="56" fill="#4a3220" /><rect x="900" y="446" width="50" height="24" fill="#5a4a38" /><rect x="980" y="450" width="40" height="20" fill="#4a5a38" /></g>) })}

      {O({ id: "chart", x: 760, y: 250, w: 110, h: 140, children: <g><rect x="760" y="250" width="110" height="140" fill="#2b2616" stroke="#8a7a3a" strokeWidth="3" /><path d="M776 290 H850 M776 320 V366 M812 290 V350 H850" stroke="#cdbf86" strokeWidth="3" fill="none" /></g> })}

      {/* mirrors + beam */}
      <g>
        {lit > 0 && <polyline className="exp-t" points={`150,40 ${mirrors.slice(0, Math.max(lit, 1)).map(([x, y]) => `${x},${y}`).join(" ")}${lit >= 3 ? " 600,330" : ""}`} fill="none" stroke="#fff6c0" strokeWidth="5" opacity=".85" style={{ filter: "drop-shadow(0 0 10px #ffe9a0)" }} />}
        {O({ id: "mirrors", x: 240, y: 70, w: 720, h: 90, children: (
          <g>{mirrors.map(([x, y, id], i) => (
            <g key={id} transform={`rotate(${m(id, 90 * (i + 1)) / 4 - 45} ${x} ${y})`}>
              <rect x={x - 38} y={y - 7} width="76" height="14" fill={ok[i] === "ok" || bloom ? "#fff6c0" : "#8fd6e8"} stroke="#cdbf86" strokeWidth="2" className="exp-t" />
            </g>))}</g>) })}
        {O({ id: "plate", x: 560, y: 340, w: 80, h: 50, children: <g><rect x="560" y="340" width="80" height="50" fill="#4a5a2c" stroke="#cdbf86" strokeWidth="2" /><path d="M572 360 H628 M572 372 H616" stroke="#e8dcc0" strokeWidth="2" /></g> })}
        <circle className="exp-t" cx="600" cy="300" r="26" fill={bloom ? "#fff6c0" : "#3a3a26"} style={{ filter: bloom ? "drop-shadow(0 0 40px #ffe9a0)" : undefined }} />
      </g>

      {/* the bloom */}
      {O({ id: "vines", x: 980, y: 180, w: 170, h: 300, children: (
        <g>{[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${1000 + i * 28} 170 q${i % 2 ? 24 : -24} 120 0 300`} stroke="#2f7a3a" strokeWidth="9" fill="none" strokeLinecap="round" />)}
          <g className="exp-t" opacity={bloom ? 1 : 0}>{Array.from({ length: 14 }, (_, i) => <circle key={i} cx={992 + (i * 37) % 150} cy={200 + (i * 53) % 260} r={7 + (i % 3) * 3} fill={i % 2 ? "#ffd27a" : "#ff9ab8"} />)}</g></g>) })}
      <g className="exp-t" opacity={bloom ? 1 : 0}>{Array.from({ length: 30 }, (_, i) => <circle key={i} cx={80 + ((i * 97) % 1040)} cy={30 + ((i * 41) % 120)} r="4" fill={i % 2 ? "#ffd27a" : "#ffc2d6"} className="exp-anim" style={{ animation: `exp-petal ${9 + (i % 5)}s linear ${-(i % 9)}s infinite` }} />)}</g>

      {bloom && O({ id: "passage", x: 1010, y: 370, w: 130, h: 200, children: <g><path d="M1010 570 V440 Q1075 350 1140 440 V570 Z" fill="#0a1a10" stroke={A} strokeWidth="3" /><path d="M1030 570 V455 Q1075 395 1120 455 V570 Z" fill="#fff6c0" opacity=".35" /></g> })}
      {p.flags.has("in-passage") && O({ id: "pod", x: 1050, y: 450, w: 50, h: 66, children: <g><ellipse cx="1075" cy="484" rx="20" ry="30" fill="#3a6a2a" stroke={A} strokeWidth="2" /><path d="M1075 456 V512" stroke="#fff6c0" strokeWidth="2" /></g> })}

      {bloom && O({ id: "specimen", x: 700, y: 500, w: 120, h: 110, children: (
        <g transform="translate(160 0)"><path d="M600 600 q-60 -40 -70 -90 M600 600 q-20 -60 0 -110 M600 600 q60 -40 70 -90" stroke="#4fae5a" strokeWidth="9" fill="none" strokeLinecap="round" />
          {fern && [[530, 510], [600, 490], [670, 510]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="9" fill="#ffb347" className="exp-anim" style={{ filter: "drop-shadow(0 0 12px #ffb347)", animation: "breathe 2.4s infinite" }} />)}</g>) })}
    </g>
  );
}
