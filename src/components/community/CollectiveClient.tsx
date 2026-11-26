"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import type { WorldCard } from "@/server/community";
import { api, ClientApiError } from "@/lib/client-api";
import { ATMOSPHERES } from "@/lib/validation";
import { WorldCardView } from "./WorldCardView";

type Page = { items: WorldCard[]; total: number; page: number; hasMore: boolean };

export function CollectiveClient({ initial }: { initial: Page }) {
  const [q, setQ] = useState("");
  const [atmosphere, setAtmosphere] = useState("");
  const [sort, setSort] = useState<"newest" | "popular">("newest");
  const [data, setData] = useState<Page>(initial);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const first = useRef(true);
  const seq = useRef(0);

  const load = useCallback(async (page: number, replace: boolean) => {
    const my = ++seq.current;
    setLoading(true); setErr(null);
    const sp = new URLSearchParams({ sort, page: String(page), pageSize: "12" });
    if (q.trim()) sp.set("q", q.trim());
    if (atmosphere) sp.set("atmosphere", atmosphere);
    try {
      const r = await api<Page>(`/api/worlds?${sp}`);
      if (my !== seq.current) return;
      setData((d) => ({ ...r, items: replace ? r.items : [...d.items, ...r.items] }));
    } catch (e) { if (my === seq.current) setErr(e instanceof ClientApiError ? e.message : "Couldn't load worlds."); }
    finally { if (my === seq.current) setLoading(false); }
  }, [q, atmosphere, sort]);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => load(1, true), 250);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <main id="main" className="page">
      <div className="mono dim">Community realities</div>
      <h1 className="display text-[clamp(2.8rem,8vw,6rem)]">The Collective</h1>
      <p className="dim mt-3 max-w-xl">Worlds made by other explorers. Wander in, leave a like, or <Link href="/creator" className="text-cyan underline">build your own</Link>.</p>

      <form role="search" onSubmit={(e) => e.preventDefault()} className="mt-8 grid gap-3 md:grid-cols-[1fr_auto_auto]">
        <label className="plate flex items-center gap-2 px-3"><Search size={16} className="dim" aria-hidden /><span className="sr-only">Search worlds</span>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search worlds…" maxLength={80} className="w-full bg-transparent py-3 outline-none placeholder:text-ivory/35" /></label>
        <label className="plate px-3"><span className="sr-only">Atmosphere</span>
          <select value={atmosphere} onChange={(e) => setAtmosphere(e.target.value)} className="h-full w-full bg-transparent py-3 outline-none [&>option]:bg-midnight">
            <option value="">All atmospheres</option>{ATMOSPHERES.map((a) => <option key={a} value={a}>{a[0] + a.slice(1).toLowerCase()}</option>)}</select></label>
        <label className="plate px-3"><span className="sr-only">Sort</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as "newest" | "popular")} className="h-full w-full bg-transparent py-3 outline-none [&>option]:bg-midnight">
            <option value="newest">Newest</option><option value="popular">Most loved</option></select></label>
      </form>

      <div className="mono dim mt-4" aria-live="polite">{loading && data.items.length === 0 ? "Searching…" : `${data.total} world${data.total === 1 ? "" : "s"}`}</div>
      {err && <p role="alert" className="field-error mt-3">{err}</p>}

      {data.items.length === 0 && !loading ? (
        <div className="plate mt-8 p-10 text-center"><p className="display text-[2rem]">No worlds match.</p><p className="dim mt-2">Try a different search, or be the first to publish one.</p></div>
      ) : (
        <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((w) => <li key={w.id}><WorldCardView w={w} /></li>)}
        </ul>
      )}
      {data.hasMore && <div className="mt-10 text-center"><button className="btn btn-ghost" disabled={loading} onClick={() => load(data.page + 1, false)}>{loading ? "Loading…" : "Load more"}</button></div>}
    </main>
  );
}
