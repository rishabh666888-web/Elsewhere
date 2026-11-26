"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { WorldPalette } from "@/db/schema";
import { ATMOSPHERE_PRESETS, worldVars } from "@/lib/realities";
import { ATMOSPHERES, THEMES } from "@/lib/validation";
import { api, ClientApiError } from "@/lib/client-api";
import { useAnnounceAchievements, useApp } from "@/lib/store";
import { WorldScene } from "@/components/scenes/WorldScene";

export type EditorWorld = {
  id: string | null; slug: string | null; status: string; moderationLocked: boolean;
  name: string; tagline: string; description: string; atmosphere: string; theme: string; palette: WorldPalette;
  loreEntries: { title: string; body: string }[];
  locations: { id?: string; name: string; description: string; x: number; y: number }[];
};

export const BLANK: EditorWorld = {
  id: null, slug: null, status: "DRAFT", moderationLocked: false, name: "", tagline: "", description: "",
  atmosphere: "SPECTRAL", theme: "skyline", palette: ATMOSPHERE_PRESETS.SPECTRAL, loreEntries: [], locations: [],
};

const TABS = ["Identity", "Look", "Places", "Lore"] as const;
type Tab = (typeof TABS)[number];
const PAL_KEYS: (keyof WorldPalette)[] = ["bg", "surface", "primary", "accent", "ink"];

export function WorldCreator({ initial }: { initial: EditorWorld }) {
  const router = useRouter();
  const { toast } = useApp();
  const announce = useAnnounceAchievements();
  const [w, setW] = useState(initial);
  const [tab, setTab] = useState<Tab>("Identity");
  const [sel, setSel] = useState<number | null>(null);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  const [dirty, setDirty] = useState(false);
  const [preview, setPreview] = useState(false);
  const map = useRef<HTMLDivElement>(null);
  const dragging = useRef<number | null>(null);

  const patch = (p: Partial<EditorWorld>) => { setW((x) => ({ ...x, ...p })); setDirty(true); };
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener("beforeunload", h); return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const body = useMemo(() => ({
    name: w.name, tagline: w.tagline, description: w.description, atmosphere: w.atmosphere, theme: w.theme, palette: w.palette,
    loreEntries: w.loreEntries, locations: w.locations,
  }), [w]);

  const fail = (e: unknown) => {
    if (e instanceof ClientApiError) { setErrs(e.details ?? {}); toast({ kind: "error", title: e.message, body: e.details ? Object.values(e.details).slice(0, 2).join(" ") : undefined }); }
    else toast({ kind: "error", title: "Something went wrong." });
  };

  const save = async (): Promise<string | null> => {
    setBusy("save"); setErrs({});
    try {
      const r = await api<{ world: { id: string; slug: string; status: string }; locations: { id: string; name: string; description: string; x: number; y: number }[] }>(
        w.id ? `/api/creator/worlds/${w.id}` : "/api/creator/worlds", { method: w.id ? "PUT" : "POST", body });
      setW((x) => ({ ...x, id: r.world.id, slug: r.world.slug, status: r.world.status, locations: r.locations.map((l) => ({ id: l.id, name: l.name, description: l.description, x: l.x, y: l.y })) }));
      setDirty(false);
      if (!w.id) router.replace(`/creator/${r.world.id}/edit`);
      toast({ kind: "success", title: "Draft saved" });
      return r.world.id;
    } catch (e) { fail(e); return null; } finally { setBusy(""); }
  };

  const publish = async () => {
    const id = dirty || !w.id ? await save() : w.id;
    if (!id) return;
    setBusy("pub");
    try {
      const r = await api<{ slug: string; newAchievements: { name: string; description: string }[] }>(`/api/creator/worlds/${id}/publish`, { method: "POST" });
      setW((x) => ({ ...x, status: "PUBLISHED" })); announce(r.newAchievements);
      toast({ kind: "success", title: "Published to the Collective" });
    } catch (e) { fail(e); } finally { setBusy(""); }
  };
  const unpublish = async () => {
    if (!w.id) return; setBusy("unpub");
    try { await api(`/api/creator/worlds/${w.id}/publish`, { method: "DELETE" }); setW((x) => ({ ...x, status: "UNPUBLISHED" })); toast({ kind: "success", title: "Unpublished" }); }
    catch (e) { fail(e); } finally { setBusy(""); }
  };
  const remove = async () => {
    if (!w.id || !confirm("Delete this world permanently?")) return;
    try { await api(`/api/creator/worlds/${w.id}`, { method: "DELETE" }); setDirty(false); router.push("/journal"); } catch (e) { fail(e); }
  };

  const setAtmosphere = (a: string) => patch({ atmosphere: a, palette: ATMOSPHERE_PRESETS[a] ?? w.palette });

  const place = (e: React.PointerEvent) => {
    const r = map.current!.getBoundingClientRect();
    const x = Math.round(Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)) * 10) / 10;
    const y = Math.round(Math.max(0, Math.min(100, ((e.clientY - r.top) / r.height) * 100)) * 10) / 10;
    return { x, y };
  };
  const addAt = (e: React.MouseEvent) => {
    if (w.locations.length >= 16 || (e.target as HTMLElement).closest("[data-marker]")) return;
    const r = map.current!.getBoundingClientRect();
    const x = Math.round(((e.clientX - r.left) / r.width) * 1000) / 10, y = Math.round(((e.clientY - r.top) / r.height) * 1000) / 10;
    patch({ locations: [...w.locations, { name: `Place ${w.locations.length + 1}`, description: "", x, y }] }); setSel(w.locations.length); setTab("Places");
  };
  const updLoc = (i: number, p: Partial<EditorWorld["locations"][number]>) => patch({ locations: w.locations.map((l, j) => (j === i ? { ...l, ...p } : l)) });
  const nudge = (e: React.KeyboardEvent, i: number) => {
    const d: Record<string, [number, number]> = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }; const v = d[e.key]; if (!v) return;
    e.preventDefault(); const l = w.locations[i]; updLoc(i, { x: Math.max(0, Math.min(100, l.x + v[0])), y: Math.max(0, Math.min(100, l.y + v[1])) });
  };

  const p = w.palette;
  const err = (k: string) => errs[k] ? <p className="field-error">{errs[k]}</p> : null;
  const published = w.status === "PUBLISHED";

  return (
    <main id="main" className="page" style={worldVars(p)}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><div className="mono dim">World Creator · {w.status}{dirty ? " · unsaved changes" : ""}</div>
          <h1 className="display text-[clamp(2.4rem,6vw,4.4rem)]">{w.name || "Untitled world"}</h1></div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-sm btn-ghost" onClick={() => setPreview(true)}>Preview</button>
          <button className="btn btn-sm btn-ghost" onClick={save} disabled={!!busy}>{busy === "save" ? "Saving…" : "Save draft"}</button>
          {published ? <button className="btn btn-sm btn-ghost" onClick={unpublish} disabled={!!busy}>Unpublish</button>
            : <button className="btn btn-sm" onClick={publish} disabled={!!busy || w.moderationLocked}>{busy === "pub" ? "Publishing…" : "Publish"}</button>}
        </div>
      </div>
      {w.moderationLocked && <p role="alert" className="field-error mt-3">Moderators unpublished this world. It can be edited but not published again.</p>}
      {Object.keys(errs).length > 0 && (
        <div role="alert" className="plate mt-4 p-4 text-sm"><div className="mono text-gold mb-1">Fix these before publishing</div>
          <ul className="list-disc pl-5 text-[#ff9aaa]">{Object.entries(errs).map(([k, v]) => <li key={k}>{v}</li>)}</ul></div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_420px]">
        <section aria-label="Map canvas">
          <div ref={map} onClick={addAt} className="plate relative aspect-[16/10] cursor-crosshair overflow-hidden touch-none">
            <WorldScene theme={w.theme} atmosphere={w.atmosphere} palette={p} seed={w.slug ?? (w.name || "new")} className="absolute inset-0 h-full w-full" particles={false} />
            <div aria-hidden className="absolute inset-0 opacity-30" style={{ backgroundImage: `linear-gradient(${p.primary}33 1px, transparent 1px), linear-gradient(90deg, ${p.primary}33 1px, transparent 1px)`, backgroundSize: "10% 10%" }} />
            {w.locations.map((l, i) => (
              <button key={i} data-marker aria-label={`${l.name}. Drag or use arrow keys to move.`} onClick={(e) => { e.stopPropagation(); setSel(i); setTab("Places"); }}
                onPointerDown={(e) => { dragging.current = i; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }}
                onPointerMove={(e) => { if (dragging.current === i) { const { x, y } = place(e); updLoc(i, { x, y }); } }}
                onPointerUp={() => { dragging.current = null; }} onKeyDown={(e) => nudge(e, i)}
                className="absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 cursor-grab items-center justify-center active:cursor-grabbing" style={{ left: `${l.x}%`, top: `${l.y}%` }}>
                <span className="block h-4 w-4 rotate-45" style={{ background: sel === i ? p.accent : p.primary, boxShadow: `0 0 0 3px ${p.bg}, 0 0 16px ${sel === i ? p.accent : p.primary}` }} />
                <span className="mono absolute left-full top-1/2 ml-1 -translate-y-1/2 whitespace-nowrap bg-void/70 px-1.5 py-0.5" style={{ color: p.ink }}>{l.name}</span>
              </button>
            ))}
            {w.locations.length === 0 && <div className="pointer-events-none absolute inset-0 flex items-center justify-center"><p className="mono bg-void/70 px-4 py-2">Click the map to place a location</p></div>}
          </div>
          <p className="mono dim mt-2">{w.locations.length}/16 places · click empty space to add, drag to move.</p>
        </section>

        <section aria-label="Inspector" className="plate p-5">
          <div role="tablist" className="mb-5 flex gap-1 overflow-x-auto">{TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`mono px-3 py-2 uppercase tracking-widest ${tab === t ? "bg-ivory text-void" : "dim"}`}>{t}</button>)}</div>
          {tab === "Identity" && (<div className="space-y-4">
            <label className="field"><span className="lbl">World name</span><input className="input" value={w.name} onChange={(e) => patch({ name: e.target.value })} maxLength={60} aria-invalid={!!errs.name} />{err("name")}</label>
            <label className="field"><span className="lbl">Tagline</span><input className="input" value={w.tagline} onChange={(e) => patch({ tagline: e.target.value })} maxLength={100} />{err("tagline")}</label>
            <label className="field"><span className="lbl">Description</span><textarea className="input" rows={6} value={w.description} onChange={(e) => patch({ description: e.target.value })} maxLength={2000} />{err("description")}</label>
            {w.id && <button className="mono text-[#ff9aaa]" onClick={remove}>Delete this world</button>}
          </div>)}
          {tab === "Look" && (<div className="space-y-4">
            <label className="field"><span className="lbl">Atmosphere (sets palette preset)</span><select className="input [&>option]:bg-midnight" value={w.atmosphere} onChange={(e) => setAtmosphere(e.target.value)}>{ATMOSPHERES.map((a) => <option key={a}>{a}</option>)}</select></label>
            <label className="field"><span className="lbl">Scene</span><select className="input [&>option]:bg-midnight" value={w.theme} onChange={(e) => patch({ theme: e.target.value })}>{THEMES.map((a) => <option key={a}>{a}</option>)}</select></label>
            <div className="grid grid-cols-2 gap-3">{PAL_KEYS.map((k) => (
              <label key={k} className="field"><span className="lbl">{k}</span><span className="flex items-center gap-2"><input type="color" aria-label={`${k} colour`} value={p[k]} onChange={(e) => patch({ palette: { ...p, [k]: e.target.value } })} className="h-10 w-12 bg-transparent" /><span className="mono">{p[k]}</span></span></label>))}</div>
            {err("palette")}
          </div>)}
          {tab === "Places" && (<div className="space-y-4">
            {w.locations.length === 0 && <p className="dim text-sm">No places yet. Click the map.</p>}
            <ul className="space-y-2">{w.locations.map((l, i) => (
              <li key={i} className={`p-3 ${sel === i ? "bg-ivory/8" : ""}`} style={{ boxShadow: "inset 0 0 0 1px rgba(241,237,227,.14)" }}>
                <div className="flex items-center gap-2"><input aria-label={`Name of place ${i + 1}`} className="input flex-1" value={l.name} onFocus={() => setSel(i)} onChange={(e) => updLoc(i, { name: e.target.value })} maxLength={60} />
                  <button aria-label={`Remove ${l.name}`} className="p-2 text-[#ff9aaa]" onClick={() => { patch({ locations: w.locations.filter((_, j) => j !== i) }); setSel(null); }}><Trash2 size={16} /></button></div>
                {sel === i && <textarea aria-label={`Description of ${l.name}`} className="input mt-2" rows={3} value={l.description} onChange={(e) => updLoc(i, { description: e.target.value })} maxLength={800} placeholder="What does it feel like here?" />}
                {err(`locations.${i}.name`)}{err(`locations.${i}.description`)}
              </li>))}</ul>
            {err("locations")}
          </div>)}
          {tab === "Lore" && (<div className="space-y-4">
            {w.loreEntries.map((l, i) => (
              <div key={i} className="space-y-2 p-3" style={{ boxShadow: "inset 0 0 0 1px rgba(241,237,227,.14)" }}>
                <div className="flex gap-2"><input aria-label={`Lore title ${i + 1}`} className="input flex-1" value={l.title} placeholder="Title" maxLength={80} onChange={(e) => patch({ loreEntries: w.loreEntries.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) })} />
                  <button aria-label="Remove lore entry" className="p-2 text-[#ff9aaa]" onClick={() => patch({ loreEntries: w.loreEntries.filter((_, j) => j !== i) })}><Trash2 size={16} /></button></div>
                <textarea aria-label={`Lore text ${i + 1}`} className="input" rows={4} value={l.body} maxLength={1200} onChange={(e) => patch({ loreEntries: w.loreEntries.map((x, j) => (j === i ? { ...x, body: e.target.value } : x)) })} />
              </div>))}
            {w.loreEntries.length < 12 && <button className="btn btn-sm btn-ghost" onClick={() => patch({ loreEntries: [...w.loreEntries, { title: "", body: "" }] })}><Plus size={14} aria-hidden /> Add lore</button>}
            {err("loreEntries")}
          </div>)}
        </section>
      </div>

      {preview && (
        <div role="dialog" aria-modal="true" aria-label="World preview" className="fixed inset-0 z-[70] overflow-y-auto" style={{ background: p.bg, color: p.ink }}>
          <WorldScene theme={w.theme} atmosphere={w.atmosphere} palette={p} seed={w.slug ?? (w.name || "new")} className="absolute inset-0 h-full w-full" />
          <div className="relative p-[clamp(18px,4vw,64px)]" style={{ background: `linear-gradient(transparent 20%, ${p.bg})`, minHeight: "100dvh" }}>
            <button className="btn btn-sm btn-ghost" onClick={() => setPreview(false)} autoFocus>Close preview</button>
            <div className="mt-[30vh]"><div className="mono" style={{ color: p.accent }}>{w.atmosphere} · {w.locations.length} places</div>
              <h2 className="display text-[clamp(3rem,10vw,7rem)]">{w.name || "Untitled world"}</h2><p className="display-i text-[2rem]">{w.tagline}</p>
              <p className="prose-lore mt-4 max-w-2xl">{w.description}</p>
              <ul className="mt-6 grid gap-2 md:grid-cols-2">{w.locations.map((l, i) => <li key={i} className="plate p-3"><div className="display text-[1.4rem]">{l.name}</div><p className="text-sm dim">{l.description}</p></li>)}</ul></div>
          </div>
        </div>
      )}
      {w.slug && published && <p className="mono mt-6 dim">Live at <Link href={`/worlds/${w.slug}`} className="text-cyan underline">/worlds/{w.slug}</Link></p>}
    </main>
  );
}
