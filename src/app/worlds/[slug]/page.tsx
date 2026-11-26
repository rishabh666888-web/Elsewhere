import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { loadWorldView } from "@/server/queries";
import { worldVars } from "@/lib/realities";
import { WorldScene } from "@/components/scenes/WorldScene";
import { WorldActions } from "@/components/community/WorldActions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "World" };

export default async function WorldPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const u = await getCurrentUser();
  const w = await loadWorldView(db, slug, u && { id: u.id, role: u.role });
  if (!w) notFound();
  if (w.isSystem) redirect(`/atlas?r=${w.slug}`);
  const p = w.palette;
  return (
    <main id="main" className="min-h-dvh" style={{ ...worldVars(p), background: p.bg, color: p.ink }}>
      <section className="relative flex min-h-[70vh] items-end overflow-hidden">
        <WorldScene theme={w.theme} atmosphere={w.atmosphere} palette={p} seed={w.slug} className="absolute inset-0 h-full w-full" />
        <div aria-hidden className="absolute inset-0" style={{ background: `linear-gradient(transparent 30%, ${p.bg})` }} />
        <div className="page relative w-full !pb-10">
          {w.status !== "PUBLISHED" && <p className="mono mb-3 inline-block bg-void/80 px-3 py-1 text-gold">{w.status === "DRAFT" ? "Draft preview — only you can see this" : "Unpublished — only you can see this"}</p>}
          <div className="mono" style={{ color: p.accent }}>{w.atmosphere} · {w.locations.length} places</div>
          <h1 className="display text-[clamp(3rem,10vw,7.5rem)]" style={{ textShadow: "0 2px 30px rgba(0,0,0,.6)" }}>{w.name}</h1>
          <p className="display-i text-[clamp(1.3rem,3vw,2rem)]">{w.tagline}</p>
          <div className="mono mt-4 dim">{w.creator ? <>Made by <Link className="underline underline-offset-4" href={`/explorers/${w.creator.username}`}>{w.creator.displayName}</Link></> : "Made by the Registry"}</div>
          {w.status === "PUBLISHED" && <div className="mt-3"><WorldActions world={{ slug: w.slug, liked: w.liked, bookmarked: w.bookmarked, likes: w.likes, bookmarks: w.bookmarks }} canReport={!w.isOwner} /></div>}
          {w.isOwner && <Link href={`/creator/${w.id}/edit`} className="btn btn-sm mt-3" data-cursor="hover">Edit world</Link>}
        </div>
      </section>

      <div className="page grid gap-12 lg:grid-cols-[1.2fr_1fr] !pt-6">
        <section aria-labelledby="about-h">
          <h2 id="about-h" className="mono dim">About this world</h2>
          <p className="prose-lore mt-3">{w.description}</p>
          {w.loreEntries.length > 0 && (
            <div className="mt-10 space-y-8">
              <h2 className="mono dim">Lore</h2>
              {w.loreEntries.map((l, i) => (
                <article key={i}><h3 className="display text-[1.8rem]" style={{ color: p.accent }}>{l.title}</h3><p className="prose-lore mt-1 dim">{l.body}</p></article>
              ))}
            </div>
          )}
        </section>
        <aside aria-labelledby="places-h">
          <h2 id="places-h" className="mono dim">Places</h2>
          <ol className="mt-3 space-y-3">
            {w.locations.map((l, i) => (
              <li key={l.id} className="plate p-4">
                <div className="mono" style={{ color: p.accent }}>{String(i + 1).padStart(2, "0")} · {l.coordinates}</div>
                <div className="display text-[1.6rem]">{l.name}</div>
                <p className="mt-1 text-sm dim">{l.description}</p>
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </main>
  );
}
