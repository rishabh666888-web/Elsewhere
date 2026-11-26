"use client";
import { useState } from "react";
import { Bookmark, Flag, Heart, Share2 } from "lucide-react";
import { api, ClientApiError } from "@/lib/client-api";
import { useApp } from "@/lib/store";
import { useUser } from "@/components/providers/Session";

type S = { slug: string; liked: boolean; bookmarked: boolean; likes: number; bookmarks: number; ownerId?: boolean };

/** Like / bookmark / share / report with optimistic updates that roll back on failure. */
export function WorldActions({ world, canReport = true, size = "md" }: { world: S; canReport?: boolean; size?: "sm" | "md" }) {
  const user = useUser();
  const { toast, openAuthPrompt } = useApp();
  const [s, setS] = useState(world);
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const need = (why: string) => { if (!user) { openAuthPrompt(why); return true; } return false; };

  const toggle = async (kind: "like" | "bookmark") => {
    if (need(kind === "like" ? "Sign in to like worlds." : "Sign in to bookmark worlds and find them in your journal.")) return;
    const prev = s;
    const on = kind === "like" ? !s.liked : !s.bookmarked;
    setS(kind === "like" ? { ...s, liked: on, likes: s.likes + (on ? 1 : -1) } : { ...s, bookmarked: on, bookmarks: s.bookmarks + (on ? 1 : -1) });
    try {
      const r = await api<{ likes?: number; bookmarks?: number }>(`/api/worlds/${s.slug}/${kind}`, { method: on ? "PUT" : "DELETE" });
      setS((x) => ({ ...x, ...(r.likes !== undefined ? { likes: r.likes } : {}), ...(r.bookmarks !== undefined ? { bookmarks: r.bookmarks } : {}) }));
    } catch (e) { setS(prev); toast({ kind: "error", title: e instanceof ClientApiError ? e.message : "Couldn't save that." }); }
  };

  const share = async () => {
    const url = `${location.origin}/worlds/${s.slug}`;
    try {
      if (navigator.share) await navigator.share({ url, title: "ELSEWHERE" });
      else { await navigator.clipboard.writeText(url); toast({ kind: "success", title: "Link copied" }); }
    } catch { /* cancelled */ }
  };

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true);
    try {
      const r = await api<{ alreadyReported: boolean }>(`/api/worlds/${s.slug}/report`, { body: { reason } });
      toast({ kind: "success", title: r.alreadyReported ? "You already reported this world" : "Report sent to the moderators" });
      setReporting(false); setReason("");
    } catch (e2) { toast({ kind: "error", title: e2 instanceof ClientApiError ? (e2.details?.reason ?? e2.message) : "Couldn't send report." }); }
    finally { setBusy(false); }
  };

  const b = `inline-flex items-center gap-1.5 ${size === "sm" ? "min-h-9 px-2" : "min-h-11 px-3"} mono hover:text-ivory`;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-1">
        <button className={b} aria-pressed={s.liked} onClick={() => toggle("like")} aria-label={`Like (${s.likes})`} data-cursor="hover"><Heart size={16} fill={s.liked ? "currentColor" : "none"} className={s.liked ? "text-[#ff6b81]" : ""} aria-hidden />{s.likes}</button>
        <button className={b} aria-pressed={s.bookmarked} onClick={() => toggle("bookmark")} aria-label={`Bookmark (${s.bookmarks})`} data-cursor="hover"><Bookmark size={16} fill={s.bookmarked ? "currentColor" : "none"} className={s.bookmarked ? "text-gold" : ""} aria-hidden />{s.bookmarks}</button>
        <button className={b} onClick={share} aria-label="Share" data-cursor="hover"><Share2 size={16} aria-hidden /></button>
        {canReport && <button className={b} onClick={() => (need("Sign in to report a world.") ? null : setReporting((v) => !v))} aria-label="Report" aria-expanded={reporting} data-cursor="hover"><Flag size={16} aria-hidden /></button>}
      </div>
      {reporting && (
        <form onSubmit={submitReport} className="plate mt-2 p-4">
          <label className="field"><span className="lbl">Why are you reporting this world?</span>
            <textarea className="input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} minLength={10} maxLength={500} required /></label>
          <div className="mt-3 flex gap-2"><button className="btn btn-sm" disabled={busy || reason.trim().length < 10}>Send report</button><button type="button" className="btn btn-sm btn-ghost" onClick={() => setReporting(false)}>Cancel</button></div>
        </form>
      )}
    </div>
  );
}
