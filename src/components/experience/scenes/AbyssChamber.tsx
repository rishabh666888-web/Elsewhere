import type { SceneProps } from "../SceneObject";

export function AbyssChamber(p: SceneProps) {
  const O = p.objects.Object;
  const on = p.flags.has("power-restored"), rev = p.flags.has("structure-revealed"), dec = p.flags.has("signal-decoded"), heard = p.flags.has("passes-heard");
  const A = p.accent;
  return (
    <g>
      <g aria-hidden="true" pointerEvents="none">
        <defs><linearGradient id="abyss-titanium"><stop stopColor="#0c1c28" /><stop offset=".43" stopColor="#406476" /><stop offset=".52" stopColor="#132c3a" /><stop offset="1" stopColor="#07101b" /></linearGradient></defs>
        {[0,1].map(i=><g key={i} transform={i ? "translate(1200 0) scale(-1 1)" : undefined}>
          <path d="M0 28 272 0 382 87 374 120 250 47 84 60 84 342 275 455 228 504 0 413Z" fill="url(#abyss-titanium)" stroke="#426174" strokeWidth="3" />
          <path d="m0 75 55-5v289l187 113 M0 89l42-4v281l185 112" fill="none" stroke="#708894" strokeWidth="3" />
          {[0,1,2,3,4].map(j=><circle key={j} cx="73" cy={88+j*56} r="4" fill="#81939c" stroke="#172633" strokeWidth="2" />)}
        </g>)}
      </g>
      <rect className="exp-t" width="1200" height="700" fill="#010a12" opacity={on ? 0.05 : 0.6} pointerEvents="none" />

      {/* viewing window: pressure, sonar, bioluminescence, and the payoff */}
      {O({ id: "window", x: 380, y: 90, w: 440, h: 260, children: (
        <g>
          <defs><clipPath id="exp-win"><rect x="380" y="90" width="440" height="260" rx="130" /></clipPath><radialGradient id="exp-core"><stop offset="0" stopColor="#ffd27a" stopOpacity=".95" /><stop offset="1" stopColor="#ffd27a" stopOpacity="0" /></radialGradient></defs>
          <rect x="380" y="90" width="440" height="260" rx="130" fill="#02131f" stroke="#2c6a7a" strokeWidth="10" />
          <g clipPath="url(#exp-win)">
            <rect x="380" y="90" width="440" height="260" fill="#031b2a" />
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <circle key={i} cx={430 + ((i * 137) % 360)} cy={130 + ((i * 71) % 170)} r="4" fill={A} opacity=".8" className="exp-anim" style={{ animation: `exp-bob ${4 + (i % 4)}s ease-in-out ${-i}s infinite` }} />)}
            <circle cx="600" cy="220" r="70" fill="none" stroke={A} strokeWidth="2" className="exp-anim" style={{ transformBox: "fill-box", transformOrigin: "center", animation: on ? "exp-sonar 4s ease-out infinite" : undefined, opacity: on ? 1 : 0 }} />
            <g className="exp-t" opacity={rev ? 1 : 0}>
              <path d="M349 234Q416 213 467 218L514 196 564 195 600 158 615 197Q706 188 762 212L860 177 826 224 866 247 758 236Q646 276 539 250L472 273 492 245Q408 250 349 234Z" fill="#051219" stroke="#549292" strokeWidth="2" />
              <circle cx="600" cy="330" r="170" fill="url(#exp-core)" />
              {[150, 115, 80, 48].map((r, i) => <ellipse key={r} cx="600" cy="330" rx={r * 1.5} ry={r * 0.5} fill="none" stroke={i % 2 ? "#ffd27a" : "#ff9a3d"} strokeWidth={3} className="exp-anim" style={{ transformBox: "fill-box", transformOrigin: "center", animation: `exp-turn ${40 + i * 14}s linear infinite ${i % 2 ? "reverse" : ""}` }} />)}
              <circle cx="600" cy="330" r="14" fill="#fff6c0" />
            </g>
          </g>
        </g>) })}

      {O({ id: "gauge", x: 160, y: 140, w: 96, h: 96, children: <g><circle cx="208" cy="188" r="46" fill="#0a1a24" stroke="#4aa0b0" strokeWidth="5" /><line x1="208" y1="188" x2="238" y2="164" stroke="#ff5a5a" strokeWidth="4" /><circle cx="208" cy="188" r="5" fill="#ddd" /></g> })}

      {O({ id: "relay-bay", x: 90, y: 330, w: 200, h: 240, children: (
        <g><rect x="90" y="330" width="200" height="240" fill="#0d1d28" stroke="#3a7a8a" strokeWidth="4" />
          {[0, 1, 2, 3].map((i) => <g key={i}><rect x={108 + i * 44} y="352" width="30" height="120" fill="#06121a" stroke="#3a7a8a" /><circle className="exp-t" cx={123 + i * 44} cy="372" r="7" fill={on ? "#5dffa0" : "#3a1020"} /></g>)}
          <rect x="108" y="500" width="164" height="40" fill="#06121a" /><text x="118" y="525" fontFamily="monospace" fontSize="14" fill={on ? "#5dffa0" : "#ff5a5a"}>{on ? "ONLINE" : "OFFLINE"}</text></g>) })}
      {O({ id: "plate", x: 110, y: 586, w: 120, h: 44, children: <g><rect x="110" y="586" width="120" height="44" fill="#4a5a5a" stroke="#9ac" strokeWidth="2" /><path d="M120 602 H220 M120 616 H200" stroke="#dde" strokeWidth="2" /></g> })}

      {O({ id: "console", x: 500, y: 430, w: 220, h: 140, children: (
        <g><rect x="500" y="430" width="220" height="140" fill="#0c1a24" stroke="#3a7a8a" strokeWidth="4" /><rect className="exp-t" x="516" y="446" width="188" height="70" fill={on ? "#0a2a30" : "#050b10"} />
          {on && Array.from({ length: 24 }, (_, i) => <rect key={i} x={522 + i * 7.6} y={481 - ((i * 37) % 28) - (heard ? 4 : 0)} width="4" height={8 + ((i * 37) % 28) * 2} fill={A} opacity=".8" />)}
          {dec && <text x="526" y="512" fontFamily="monospace" fontSize="18" fill="#ffd27a">— · · ▾ — ·</text>}
          {[0, 1, 2, 3].map((i) => <circle key={i} cx={530 + i * 30} cy="548" r="7" fill={on ? A : "#223"} />)}</g>) })}

      {O({ id: "rack", x: 900, y: 330, w: 220, h: 250, children: (
        <g><rect x="900" y="330" width="220" height="250" fill="#0d1d28" stroke="#3a7a8a" strokeWidth="4" />
          {Array.from({ length: 5 }, (_, r) => Array.from({ length: 4 }, (_, c) => <rect key={`${r}${c}`} x={918 + c * 48} y={346 + r * 46} width="34" height="36" rx="8" fill={p.stage === "complete" && r === 0 && c === 0 ? "#ffd27a" : "#16323f"} stroke="#3a7a8a" />))}</g>) })}

      {O({ id: "transmitter", x: 860, y: 170, w: 90, h: 130, children: <g><rect x="860" y="230" width="90" height="70" fill="#0d1d28" stroke="#3a7a8a" strokeWidth="3" /><rect x="900" y={dec && !rev ? 182 : 214} width="10" height="60" fill="#ff9a3d" className="exp-t" /><circle cx="905" cy={dec && !rev ? 178 : 208} r="12" fill={dec ? "#ffd27a" : "#556"} className="exp-t" /></g> })}
      {O({ id: "structure", x: 380, y: 90, w: 440, h: 260, children: <rect x="380" y="90" width="440" height="260" rx="130" fill="transparent" /> })}
    </g>
  );
}
