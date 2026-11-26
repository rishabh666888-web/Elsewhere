import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { loadPublicProfile } from "@/server/queries";
import { WorldCardView } from "@/components/community/WorldCardView";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ username: string }> }): Promise<Metadata> {
  return { title: `Explorer ${(await params).username}` };
}

export default async function ExplorerPage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const u = await getCurrentUser();
  const p = await loadPublicProfile(db, username, u && { id: u.id, role: u.role });
  if (!p) notFound();
  const s = p.stats;
  return (
    <main id="main" className="page">
      <div className="mono dim">Explorer · @{p.user.username}</div>
      <h1 className="display text-[clamp(2.8rem,8vw,6rem)]">{p.user.displayName}</h1>
      {p.user.bio && <p className="prose-lore mt-3 dim">{p.user.bio}</p>}
      <div className="mono dim mt-2">Joined {new Date(p.user.createdAt).toLocaleDateString(undefined, { dateStyle: "long" })}</div>
      <dl className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[["Artifacts", s.artifactsFound], ["Mysteries solved", s.mysteriesSolved], ["Places visited", s.locationsVisited], ["Worlds published", s.publishedWorlds]].map(([k, v]) => (
          <div key={k} className="plate p-5"><dd className="display text-[2.4rem] leading-none">{v}</dd><dt className="mono dim mt-2">{k}</dt></div>
        ))}
      </dl>
      {p.achievements.length > 0 && (<><h2 className="mono dim mt-10">Achievements</h2>
        <ul className="mt-3 flex flex-wrap gap-2">{p.achievements.map((a) => <li key={a.key} className="plate px-4 py-2 text-sm" title={a.description}>{a.name}</li>)}</ul></>)}
      <h2 className="mono dim mt-10">Worlds</h2>
      {p.worlds.length === 0 ? <p className="dim mt-3">No published worlds yet.</p> : (
        <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{p.worlds.map((w) => <li key={w.id}><WorldCardView w={w} /></li>)}</ul>
      )}
    </main>
  );
}
