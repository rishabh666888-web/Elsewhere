import Link from "next/link";
import type { WorldCard } from "@/server/community";
import { WorldScene } from "@/components/scenes/WorldScene";
import { worldVars } from "@/lib/realities";
import { WorldActions } from "./WorldActions";

export function WorldCardView({ w }: { w: WorldCard }) {
  return (
    <article className="plate group flex h-full flex-col" style={worldVars(w.palette)}>
      <Link href={`/worlds/${w.slug}`} data-cursor="hover" aria-label={`Open ${w.name}`} className="block">
        <div className="relative aspect-[16/10] overflow-hidden">
          <WorldScene theme={w.theme} atmosphere={w.atmosphere} palette={w.palette} seed={w.slug} detail="card" particles={false} className="h-full w-full transition-transform duration-700 group-hover:scale-105" />
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/2" style={{ background: `linear-gradient(transparent, ${w.palette.bg})` }} />
          <span className="mono absolute left-3 top-3 bg-void/70 px-2 py-0.5" style={{ color: w.palette.accent }}>{w.atmosphere}</span>
          {w.isDemo && <span className="mono absolute right-3 top-3 bg-void/70 px-2 py-0.5 text-gold">Featured</span>}
        </div>
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="display text-[1.9rem] leading-none"><Link href={`/worlds/${w.slug}`} data-cursor="hover">{w.name}</Link></h3>
        <p className="display-i mt-1 text-[1.1rem] dim">{w.tagline}</p>
        <p className="mt-3 line-clamp-3 text-sm dim">{w.description}</p>
        <div className="mono dim mt-4 flex items-center gap-3">
          <span>{w.locationCount} places</span>
          {w.creator ? <Link href={`/explorers/${w.creator.username}`} className="underline decoration-ivory/30 underline-offset-4 hover:text-ivory">by {w.creator.displayName}</Link> : <span>by the Registry</span>}
        </div>
        <div className="mt-auto pt-3"><WorldActions size="sm" world={w} /></div>
      </div>
    </article>
  );
}
