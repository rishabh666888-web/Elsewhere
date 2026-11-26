import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { loadOwnedWorld } from "@/server/creator";
import { WorldCreator, type EditorWorld } from "@/components/creator/WorldCreator";

export const metadata: Metadata = { title: "Edit World" };
export const dynamic = "force-dynamic";

export default async function EditWorld({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await getCurrentUser();
  if (!u) redirect(`/login?next=/creator/${id}/edit`);
  let data;
  try { data = await loadOwnedWorld(db, u.id, id); } catch { notFound(); }
  const { world: w, locations } = data;
  const initial: EditorWorld = {
    id: w.id, slug: w.slug, status: w.status, moderationLocked: w.moderationLocked, name: w.name, tagline: w.tagline, description: w.description,
    atmosphere: w.atmosphere, theme: w.theme, palette: w.palette, loreEntries: w.loreEntries,
    locations: locations.map((l) => ({ id: l.id, name: l.name, description: l.description, x: l.x, y: l.y })),
  };
  return <WorldCreator initial={initial} />;
}
