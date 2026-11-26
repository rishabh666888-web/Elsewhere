import { WorldScene } from "@/components/scenes/WorldScene";
import { REALITY_META } from "@/lib/realities";

/** Atmospheric artwork for the entrance screens: a dim skyline behind slowly turning gateway rings. */
export function PortalArt({ quote, cite }: { quote: string; cite: string }) {
  const p = REALITY_META.nocturne.palette;
  return (
    <div className="relative h-full min-h-[280px] overflow-hidden">
      <WorldScene theme="skyline" atmosphere="NEON" palette={p} seed="auth-art" className="absolute inset-0" />
      <svg aria-hidden viewBox="0 0 600 600" className="absolute left-1/2 top-[44%] h-[88%] w-auto -translate-x-1/2 -translate-y-1/2 opacity-70">
        <defs><radialGradient id="pa"><stop offset="0" stopColor="#7fe7eb" stopOpacity=".5" /><stop offset=".6" stopColor="#9b8ad6" stopOpacity=".12" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient></defs>
        <circle cx="300" cy="300" r="260" fill="url(#pa)" />
        {[250, 200, 150, 100].map((r, i) => <circle key={r} cx="300" cy="300" r={r} fill="none" stroke={i === 0 ? "#d8b879" : "#7fe7eb"} strokeWidth={i ? 1 : 1.5} strokeDasharray={i % 2 ? "2 10" : i === 2 ? "40 12" : "none"} style={{ transformOrigin: "300px 300px", animation: `${i % 2 ? "spin" : "spin-r"} ${40 + i * 18}s linear infinite` }} />)}
        <circle cx="300" cy="300" r="44" fill="#080b12" stroke="#7fe7eb" />
      </svg>
      <figure className="absolute inset-x-0 bottom-0 p-8 md:p-12">
        <blockquote className="display-i max-w-md text-[clamp(1.4rem,2.6vw,2.2rem)] leading-tight">“{quote}”</blockquote>
        <figcaption className="mono dim mt-3">{cite}</figcaption>
      </figure>
    </div>
  );
}
