import type { SceneProps } from "../SceneObject";

/** Overlay for the Last Train Station. Everything visible here is a function of server flags, so reload restores it exactly. */
export function NocturneStation(p: SceneProps) {
  const O = p.objects.Object;
  const on = p.flags.has("power-restored"), open = p.flags.has("door-open"), arrived = p.flags.has("train-arrived"), aboard = p.flags.has("aboard");
  const A = p.accent, warm = "#ffd9a0";
  const fuseHere = p.avail.has("take-fuse"), schemHere = p.avail.has("take-diagram"), fused = p.flags.has("fuse-fitted") || on;
  return (
    <g>
      <g aria-hidden="true" pointerEvents="none">
        <defs>
          <pattern id="station-rain" width="53" height="69" patternUnits="userSpaceOnUse"><path d="m4 1 -4 14 m39 24 -6 21" stroke="#90b8ce" opacity=".34" /></pattern>
          <linearGradient id="platform-concrete" x2=".2" y2="1"><stop stopColor="#454258" /><stop offset="1" stopColor="#151522" /></linearGradient>
        </defs>
        <path d="M0 0H1200V320L680 270 0 360Z" fill="url(#station-rain)" />
        <path d="M0 432 680 286 1200 361V542L680 374 0 700Z" fill="url(#platform-concrete)" />
        <path d="M0 670 680 366 1200 526" fill="none" stroke="#c9a96e" strokeWidth="5" strokeDasharray="18 6" />
        <path d="m530 700 184-318 486 226 M695 700l27-306 478 266" fill="none" stroke="#9192a5" strokeWidth="4" />
        {[0, 158, 315].map((x, i) => <g key={x} transform={`translate(${x} ${i * 35}) scale(${1-i*.18})`}>
          <path d="M18 455V0h30v112Q83 65 213 49L211 61Q73 89 48 160v289Z" fill="#121523" stroke="#565566" strokeWidth="3" />
          <path d="m54 96 64-43 51 7 M52 112l53-29-8-20" fill="none" stroke="#626578" strokeWidth="4" />
          <path className="exp-t" style={{transitionDelay: `${i*180}ms`}} d="m70 122 89-37" stroke={on ? warm : "#5e6170"} strokeWidth="5" />
        </g>)}
      </g>
      {/* unpowered gloom lifts when the station wakes */}
      <rect className="exp-t" width="1200" height="700" fill="#02010a" opacity={on ? 0 : 0.55} pointerEvents="none" />

      {O({ id: "board", x: 470, y: 150, w: 260, h: 130, children: (
        <g>
          <rect x="470" y="150" width="260" height="130" fill="#05040f" stroke="#2a2a4a" strokeWidth="3" />
          {[0, 1, 2, 3].map((i) => <rect key={i} x="486" y={166 + i * 26} width="228" height="14" fill="#16162c" />)}
          <g className="exp-t" opacity={on ? 1 : 0}>
            {[0, 2, 3].map((i) => <rect key={i} x="486" y={166 + i * 26} width="228" height="14" fill={A} opacity=".18" />)}
            <rect x="486" y="192" width="228" height="14" fill={A} opacity=".85" />
            <text x="494" y="203" fontFamily="monospace" fontSize="10.5" fill="#0a0818" fontWeight="700">03:17  PLATFORM 9  NOT IN SERVICE</text>
          </g>
          <g className={`exp-t ${on ? "exp-anim" : ""}`} style={on ? { animation: "exp-flicker 1.6s 1" } : undefined}><rect x="470" y="150" width="260" height="130" fill={A} opacity={on ? 0.08 : 0} /></g>
        </g>) })}

      {O({ id: "door", x: 230, y: 290, w: 170, h: 230, children: (
        <g>
          <rect x="226" y="286" width="178" height="238" fill="#0b0a1a" stroke="#34345c" strokeWidth="4" />
          <rect className="exp-t" x="232" y="292" width="166" height="226" fill={warm} opacity={open ? 0.5 : 0} />
          <rect className="exp-t" x="232" y="292" width="166" height="226" fill="#12102a" style={{ transformBox: "fill-box", transformOrigin: "left", transform: open ? "scaleX(0.16)" : "scaleX(1)" }} />
          <circle cx="388" cy="308" r="6" fill={open ? "#5dffa0" : "#ff3d55"} className="exp-t" />
          <text x="244" y="280" fontFamily="monospace" fontSize="11" fill="#7c7cb0">CONTROL</text>
        </g>) })}
      {open && (
        <g>
          {O({ id: "logbook", x: 252, y: 462, w: 64, h: 34, children: <g><rect x="252" y="470" width="64" height="26" fill="#2a2038" /><rect x="258" y="462" width="52" height="10" fill="#e8dcc0" transform="rotate(-6 284 467)" /></g> })}
          {O({ id: "lever", x: 336, y: 340, w: 40, h: 120, children: <g><rect x="352" y="400" width="8" height="60" fill="#4a4a5c" /><circle cx="356" cy="392" r="12" fill={A} /><rect x="340" y="450" width="40" height="14" fill="#1c1c30" stroke="#4a4a6c" /></g> })}
        </g>
      )}

      {O({ id: "cabinet", x: 100, y: 410, w: 112, h: 210, children: (
        <g>
          <rect x="100" y="410" width="112" height="210" fill="#1a1530" stroke="#3a3a66" strokeWidth="3" />
          <polygon points="100,410 60,430 60,610 100,620" fill="#241d3e" />
          <rect x="116" y="430" width="80" height="150" fill="#0b0918" />
          <rect x="124" y="440" width="64" height="40" fill="#d9cfa8" opacity=".75" />
          {fuseHere && <circle cx="156" cy="470" r="9" fill="#ffe9a0" className="exp-anim" style={{ filter: "drop-shadow(0 0 10px #ffe9a0)", animation: "breathe 2.4s infinite" }} />}
        </g>) })}

      {O({ id: "noticeboard", x: 424, y: 360, w: 120, h: 90, children: (
        <g transform="translate(24 0)"><rect x="400" y="360" width="120" height="90" fill="#1d1a33" stroke="#4a4a78" strokeWidth="3" />
          <rect x="412" y="372" width="30" height="40" fill="#b8b0a0" opacity=".5" /><rect x="450" y="376" width="26" height="32" fill="#b8b0a0" opacity=".4" />
          {schemHere && <rect x="470" y="396" width="40" height="46" fill="#9fc4ff" opacity=".8" className="exp-anim" style={{ animation: "breathe 2.4s infinite" }} />}</g>) })}

      {O({ id: "panel", x: 560, y: 470, w: 150, h: 130, children: (
        <g>
          <rect x="560" y="470" width="150" height="130" fill="#14122a" stroke="#3a3a66" strokeWidth="3" />
          {[0, 1, 2, 3].map((i) => <g key={i}><rect x={576 + i * 32} y="486" width="22" height="46" fill="#0a0918" stroke="#4a4a78" /><circle className="exp-t" cx={587 + i * 32} cy="500" r="5" fill={on ? "#5dffa0" : "#3a1020"} /></g>)}
          <rect x="612" y="554" width="46" height="30" fill="#0a0918" stroke="#4a4a78" /><rect className="exp-t" x="624" y="558" width="22" height="22" fill={fused ? "#ffe9a0" : "transparent"} />
        </g>) })}

      {O({ id: "tracks", x: 790, y: 520, w: 320, h: 150, children: <rect x="790" y="520" width="320" height="150" fill="transparent" /> })}

      {/* the 03:17, arriving along the track */}
      <g className="exp-t" style={{ transform: arrived ? "translateX(0)" : "translateX(860px)", opacity: arrived ? 1 : 0 }}>
        <g transform="translate(110 0)"><polygon points="640,360 1200,400 1200,570 640,540" fill="#1b1d3a" stroke="#4a5090" strokeWidth="3" />
        {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={690 + i * 96} y={400 + i * 7} width="62" height="48" fill={warm} opacity={aboard ? 0.95 : 0.7} />)}
        <circle cx="640" cy="470" r="14" fill="#fff" style={{ filter: "drop-shadow(0 0 22px #fff)" }} />
        {O({ id: "train-door", x: 760, y: 440, w: 78, h: 110, children: <rect x="760" y="440" width="78" height="110" fill={aboard ? warm : "#0a0a18"} opacity={aboard ? 0.55 : 1} stroke="#6a70b0" strokeWidth="3" /> })}
        {aboard && O({ id: "seat", x: 900, y: 470, w: 96, h: 66, children: <g><rect x="900" y="494" width="96" height="42" fill="#3a2a40" /><rect x="900" y="470" width="96" height="30" fill="#4a3650" /><rect x="940" y="486" width="22" height="26" fill="#e8dcc0" /></g> })}
      </g></g>
    </g>
  );
}
