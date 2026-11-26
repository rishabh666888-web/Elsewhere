"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { usePrefersReducedMotion } from "@/components/fx/useReducedMotion";

const PortalScene = dynamic(() => import("./PortalScene"), { ssr: false });

function hasWebGL() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; }
}

/** WebGL portal when available; a CSS/SVG portal otherwise (and always beneath, so there is never a blank frame). */
export function PortalBackdrop() {
  const reduced = usePrefersReducedMotion();
  const [gl, setGl] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- WebGL support can only be detected on the client
  useEffect(() => { setGl(hasWebGL()); }, []);
  return (
    <div aria-hidden className="absolute inset-0">
      <svg viewBox="0 0 600 600" className="absolute left-1/2 top-1/2 h-[min(120vh,120vw)] w-auto -translate-x-1/2 -translate-y-1/2 opacity-80">
        <defs><radialGradient id="pb"><stop offset="0" stopColor="#7fe7eb" stopOpacity=".28" /><stop offset=".55" stopColor="#9b8ad6" stopOpacity=".1" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient></defs>
        <circle cx="300" cy="300" r="290" fill="url(#pb)" />
        {[250, 205, 160, 115].map((r, i) => <circle key={r} cx="300" cy="300" r={r} fill="none" stroke={i === 0 ? "#d8b879" : "#7fe7eb"} strokeWidth={i ? 1 : 1.5} strokeDasharray={i % 2 ? "2 10" : i === 2 ? "40 12" : "none"} style={reduced ? undefined : { transformOrigin: "300px 300px", animation: `${i % 2 ? "spin" : "spin-r"} ${40 + i * 18}s linear infinite` }} />)}
        <circle cx="300" cy="300" r="60" fill="#05070d" stroke="#d8b879" />
      </svg>
      {gl && <div className="absolute inset-0"><PortalScene reduced={reduced} /></div>}
    </div>
  );
}
