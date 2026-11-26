import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { loadMysteryList } from "@/server/queries";
import { REALITY_META, worldVars, type Reality } from "@/lib/realities";

export const metadata: Metadata = { title: "Mystery Archive" };
export const dynamic = "force-dynamic";

export default async function MysteriesPage() {
  const u = await getCurrentUser();
  const list = await loadMysteryList(db, u?.id ?? null);
  return (
    <main id="main" className="page">
      <div className="mono dim">Case files</div>
      <h1 className="display text-[clamp(2.8rem,8vw,6rem)]">Mystery Archive</h1>
      <p className="dim mt-3 max-w-xl">Three events the city cannot explain. Gather evidence in the worlds, link what belongs together, and present a theory.</p>
      {!u && <p className="plate mt-6 px-4 py-3 text-sm dim">Mysteries are tracked on your account. <Link href="/register?next=/mysteries" className="text-cyan underline">Create one</Link> to collect evidence and present theories.</p>}
      <ul className="mt-10 grid gap-5 md:grid-cols-3">
        {list.map((m) => {
          const pal = REALITY_META[m.worldSlug as Reality].palette;
          return (
            <li key={m.slug}>
              <Link href={`/mysteries/${m.slug}`} data-cursor="hover" style={worldVars(pal)} className="plate group block h-full p-6 transition-transform hover:-translate-y-1">
                <div className="mono" style={{ color: pal.accent }}>{m.worldName}</div>
                <h2 className="display mt-2 text-[2.2rem] leading-[0.95]">{m.title}</h2>
                <p className="dim mt-3 text-sm">{m.question}</p>
                <div className="mt-6" role="img" aria-label={`${m.cluesFound} of ${m.cluesTotal} clues found`}>
                  <div className="flex gap-1">{Array.from({ length: m.cluesTotal }, (_, i) => <span key={i} className="h-1.5 flex-1" style={{ background: i < m.cluesFound ? pal.accent : "rgba(241,237,227,.18)" }} />)}</div>
                </div>
                <div className="mono mt-2" style={{ color: pal.accent }}>{m.solved ? "Solved" : `${m.cluesFound}/${m.cluesTotal} clues${m.attempts ? ` · ${m.attempts} attempt${m.attempts > 1 ? "s" : ""}` : ""}`}</div>
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
