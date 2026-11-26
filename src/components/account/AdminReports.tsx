"use client";
import Link from "next/link";
import { useState } from "react";
import { api, ClientApiError } from "@/lib/client-api";
import { useApp } from "@/lib/store";

type R = { id: string; reason: string; createdAt: string; worldSlug: string; worldName: string; worldStatus: string; worldDescription: string; reporter: string };

export function AdminReports({ initial }: { initial: R[] }) {
  const [list, setList] = useState(initial);
  const { toast } = useApp();
  const act = async (id: string, action: "dismiss" | "unpublish") => {
    try { await api(`/api/admin/reports/${id}`, { body: { action } }); setList((l) => l.filter((r) => r.id !== id)); toast({ kind: "success", title: action === "dismiss" ? "Report dismissed" : "World unpublished" }); }
    catch (e) { toast({ kind: "error", title: e instanceof ClientApiError ? e.message : "Action failed" }); }
  };
  if (list.length === 0) return <p className="plate mt-8 p-8 dim">No open reports. The Collective is quiet.</p>;
  return (
    <ul className="mt-8 space-y-4">
      {list.map((r) => (
        <li key={r.id} className="plate p-5">
          <div className="mono dim">{new Date(r.createdAt).toLocaleString()} · reported by @{r.reporter} · {r.worldStatus}</div>
          <h2 className="display mt-1 text-[1.8rem]"><Link href={`/worlds/${r.worldSlug}`} className="underline decoration-ivory/30 underline-offset-4">{r.worldName}</Link></h2>
          <p className="mt-2 text-sm dim">{r.worldDescription.slice(0, 200)}</p>
          <blockquote className="mt-3 border-l-2 border-gold pl-3 text-sm">{r.reason}</blockquote>
          <div className="mt-4 flex gap-2"><button className="btn btn-sm btn-ghost" onClick={() => act(r.id, "dismiss")}>Dismiss</button><button className="btn btn-sm btn-danger" onClick={() => act(r.id, "unpublish")}>Unpublish world</button></div>
        </li>
      ))}
    </ul>
  );
}

