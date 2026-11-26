"use client";
import Link from "next/link";
import { useState } from "react";
import type { loadJournal } from "@/server/queries";
import type { WorldPalette } from "@/db/schema";
import { REALITY_META, worldVars, type Reality } from "@/lib/realities";
import { api, ClientApiError } from "@/lib/client-api";
import { useAnnounceAchievements, useApp } from "@/lib/store";
import { ArtifactGlyph } from "@/components/artifacts/ArtifactGlyph";

type J = Awaited<ReturnType<typeof loadJournal>>;
type Note = { id: string; title: string; body: string; createdAt: string };
type MyWorld = { id: string; slug: string; name: string; status: string; updatedAt: string; moderationLocked: boolean };
type Bookmark = { slug: string; name: string; tagline: string; atmosphere: string; theme: string; palette: WorldPalette };

const TABS = ["Overview", "Worlds", "Artifacts", "Mysteries", "Field notes", "Achievements", "Creations"] as const;
type Tab = (typeof TABS)[number];

export function JournalClient({ name, journal, bookmarks, worlds, notes: initialNotes }: { name: string; journal: J; bookmarks: Bookmark[]; worlds: MyWorld[]; notes: Note[] }) {
  const [tab, setTab] = useState<Tab>("Overview");
  const s = journal.stats;
  return (
    <main id="main" className="page">
      <div className="mono dim">Property of {name}</div>
      <h1 className="display text-[clamp(2.8rem,8vw,6rem)]">Explorer&apos;s Journal</h1>
      <div role="tablist" aria-label="Journal sections" className="scroll-thin -mx-1 mt-8 flex gap-1 overflow-x-auto px-1 pb-2">
        {TABS.map((t) => (
          <button key={t} role="tab" id={`tab-${t}`} aria-selected={tab === t} aria-controls="journal-panel" onClick={() => setTab(t)} data-cursor="hover"
            className={`mono shrink-0 px-4 py-2.5 uppercase tracking-widest ${tab === t ? "bg-ivory text-void" : "dim shadow-[inset_0_0_0_1px_rgba(241,237,227,.2)] hover:text-ivory"}`}>{t}</button>
        ))}
      </div>
      <div id="journal-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="mt-8">
        {tab === "Overview" && (
          <>
            <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {[["Artifacts", `${s.artifactsFound}/${s.totalArtifacts}`], ["Mysteries solved", `${s.mysteriesSolved}/${s.totalMysteries}`], ["Places visited", String(s.locationsVisited)], ["Worlds visited", String(s.worldsVisited)], ["Field notes", String(s.notes)], ["Worlds published", String(s.publishedWorlds)], ["Achievements", `${journal.achievements.filter((a) => a.unlockedAt).length}/${journal.achievements.length}`], ["Bookmarks", String(bookmarks.length)]].map(([k, v]) => (
                <div key={k} className="plate p-5"><dd className="display text-[2.6rem] leading-none">{v}</dd><dt className="mono dim mt-2">{k}</dt></div>
              ))}
            </dl>
            {s.locationsVisited === 0 && <p className="plate mt-6 p-6 dim">Your journal is empty. <Link href="/atlas" className="text-cyan underline">Open the Atlas</Link> and step into somewhere.</p>}
          </>
        )}
        {tab === "Worlds" && (
          <div className="space-y-5">
            <ul className="grid gap-3 md:grid-cols-3">
              {journal.worldProgress.map((w) => {
                const pal = REALITY_META[w.worldSlug as Reality]?.palette;
                return (
                  <li key={w.worldSlug} className="plate p-5" style={pal && worldVars(pal)}>
                    <div className="mono" style={{ color: pal?.accent }}>{REALITY_META[w.worldSlug as Reality]?.name ?? w.worldSlug}</div>
                    <div className="display text-[2.4rem]">{w.seen}/{w.total}</div>
                    <div className="mono dim">places explored</div>
                    <div className="mt-3 h-1.5 bg-ivory/15" role="img" aria-label={`${w.seen} of ${w.total}`}><div className="h-full" style={{ width: `${w.total ? (w.seen / w.total) * 100 : 0}%`, background: pal?.accent }} /></div>
                    <Link href={`/atlas?r=${w.worldSlug}`} className="mono mt-3 inline-block text-cyan underline">Return</Link>
                  </li>
                );
              })}
            </ul>
            <h2 className="mono dim pt-4">Bookmarked worlds</h2>
            {bookmarks.length === 0 ? <p className="dim">Nothing bookmarked yet. Browse <Link href="/collective" className="text-cyan underline">the Collective</Link>.</p> : (
              <ul className="grid gap-3 md:grid-cols-3">{bookmarks.map((b) => (
                <li key={b.slug}><Link href={`/worlds/${b.slug}`} className="plate block p-4" style={worldVars(b.palette)} data-cursor="hover"><div className="mono" style={{ color: b.palette.accent }}>{b.atmosphere}</div><div className="display text-[1.6rem]">{b.name}</div><div className="dim text-sm">{b.tagline}</div></Link></li>
              ))}</ul>
            )}
          </div>
        )}
        {tab === "Artifacts" && (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {journal.artifacts.map((a) => {
              const pal = REALITY_META[a.worldSlug as Reality].palette;
              return (
                <li key={a.slug}><Link href={`/artifacts/${a.slug}`} className="plate block p-3" data-cursor="hover" aria-label={a.discovered ? a.name ?? a.designation : `Unrecovered ${a.designation}`}>
                  <ArtifactGlyph kind={a.glyph} tone={pal.primary} accent={pal.accent} locked={!a.discovered} className="aspect-square w-full" />
                  <div className="mono mt-2 dim">{a.designation}</div><div className="text-sm">{a.discovered ? a.name : "—"}</div>
                  {a.discoveredAt && <div className="mono dim">{new Date(a.discoveredAt).toLocaleDateString()}</div>}
                </Link></li>
              );
            })}
          </ul>
        )}
        {tab === "Mysteries" && (
          <ul className="grid gap-3 md:grid-cols-3">
            {journal.mysteries.map((m) => (
              <li key={m.slug} className="plate p-5"><div className="mono" style={{ color: REALITY_META[m.worldSlug as Reality].palette.accent }}>{m.worldName}</div>
                <div className="display text-[1.8rem]">{m.title}</div>
                <div className="mono dim mt-2">{m.solved ? "Solved" : m.started ? `${m.cluesFound}/${m.cluesTotal} clues · ${m.attempts} attempts` : "Not started"}</div>
                <Link href={`/mysteries/${m.slug}`} className="mono mt-3 inline-block text-cyan underline">{m.solved ? "Review case" : "Continue"}</Link></li>
            ))}
          </ul>
        )}
        {tab === "Field notes" && <Notes initial={initialNotes} />}
        {tab === "Achievements" && (
          <ul className="grid gap-3 md:grid-cols-2">
            {journal.achievements.map((a) => (
              <li key={a.key} className={`plate p-5 ${a.unlockedAt ? "" : "opacity-50"}`}>
                <div className="display text-[1.6rem]">{a.unlockedAt ? a.name : "Locked"}</div>
                <p className="text-sm dim">{a.unlockedAt ? a.description : "Keep exploring to reveal this."}</p>
                {a.unlockedAt && <div className="mono mt-2 text-gold">{new Date(a.unlockedAt).toLocaleDateString()}</div>}
              </li>
            ))}
          </ul>
        )}
        {tab === "Creations" && (
          <div>
            <Link href="/creator/new" className="btn btn-sm" data-cursor="hover">New world</Link>
            {worlds.length === 0 ? <p className="dim mt-6">You haven&apos;t built a world yet.</p> : (
              <ul className="mt-6 space-y-3">{worlds.map((w) => (
                <li key={w.id} className="plate flex flex-wrap items-center justify-between gap-3 p-4">
                  <div><div className="display text-[1.6rem]">{w.name}</div><div className="mono dim">{w.status}{w.moderationLocked ? " · locked by moderators" : ""} · edited {new Date(w.updatedAt).toLocaleDateString()}</div></div>
                  <div className="flex gap-2"><Link className="btn btn-sm btn-ghost" href={`/worlds/${w.slug}`}>View</Link><Link className="btn btn-sm" href={`/creator/${w.id}/edit`}>Edit</Link></div>
                </li>))}</ul>
            )}
          </div>
        )}
      </div>
    </main>
  );
}

function Notes({ initial }: { initial: Note[] }) {
  const { toast } = useApp();
  const announce = useAnnounceAchievements();
  const [notes, setNotes] = useState(initial);
  const [editing, setEditing] = useState<string | null>(null);
  const [title, setTitle] = useState(""); const [body, setBody] = useState("");
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const reset = () => { setEditing(null); setTitle(""); setBody(""); setErr(null); };

  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(null);
    try {
      if (editing) {
        const n = await api<Note>(`/api/journal/${editing}`, { method: "PATCH", body: { title, body } });
        setNotes((l) => l.map((x) => (x.id === editing ? { ...x, title: n.title, body: n.body } : x)));
      } else {
        const r = await api<{ note: Note; newAchievements: { name: string; description: string }[] }>("/api/journal", { body: { title, body } });
        setNotes((l) => [{ ...r.note, createdAt: new Date(r.note.createdAt).toISOString() }, ...l]); announce(r.newAchievements);
      }
      reset();
    } catch (e2) { setErr(e2 instanceof ClientApiError ? (e2.details?.title ?? e2.message) : "Couldn't save."); }
    finally { setBusy(false); }
  };
  const del = async (id: string) => {
    if (!confirm("Delete this note?")) return;
    try { await api(`/api/journal/${id}`, { method: "DELETE" }); setNotes((l) => l.filter((n) => n.id !== id)); if (editing === id) reset(); }
    catch { toast({ kind: "error", title: "Couldn't delete the note." }); }
  };
  return (
    <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
      <form onSubmit={save} className="plate h-fit space-y-4 p-5">
        <h2 className="display text-[1.6rem]">{editing ? "Edit note" : "New field note"}</h2>
        <label className="field"><span className="lbl">Title</span><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required /></label>
        <label className="field"><span className="lbl">Observations</span><textarea className="input" rows={6} value={body} onChange={(e) => setBody(e.target.value)} maxLength={8000} /></label>
        {err && <p role="alert" className="field-error">{err}</p>}
        <div className="flex gap-2"><button className="btn btn-sm" disabled={busy || !title.trim()}>{editing ? "Save" : "Add note"}</button>{editing && <button type="button" className="btn btn-sm btn-ghost" onClick={reset}>Cancel</button>}</div>
      </form>
      <ul className="space-y-3">
        {notes.length === 0 && <li className="dim">No notes yet. Write down what you notice.</li>}
        {notes.map((n) => (
          <li key={n.id} className="plate p-5">
            <div className="flex items-start justify-between gap-3"><div><h3 className="display text-[1.5rem]">{n.title}</h3><div className="mono dim">{new Date(n.createdAt).toLocaleString()}</div></div>
              <div className="flex gap-2"><button className="mono text-cyan" onClick={() => { setEditing(n.id); setTitle(n.title); setBody(n.body); }}>Edit</button><button className="mono text-[#ff9aaa]" onClick={() => del(n.id)}>Delete</button></div></div>
            <p className="mt-3 whitespace-pre-wrap text-sm dim">{n.body}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
