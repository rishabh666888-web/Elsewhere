import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { loadJournal } from "@/server/queries";
import { myBookmarks } from "@/server/community";
import { listMyWorlds } from "@/server/creator";
import { listNotes } from "@/server/journal";
import { JournalClient } from "@/components/journal/JournalClient";

export const metadata: Metadata = { title: "Explorer's Journal" };
export const dynamic = "force-dynamic";

export default async function JournalPage() {
  const u = await getCurrentUser();
  if (!u) redirect("/login?next=/journal");
  const [j, bookmarks, mine, notes] = await Promise.all([loadJournal(db, u.id), myBookmarks(db, u.id), listMyWorlds(db, u.id), listNotes(db, u.id)]);
  const worlds = mine.map((w) => ({ id: w.id, slug: w.slug, name: w.name, status: w.status, updatedAt: w.updatedAt.toISOString(), moderationLocked: w.moderationLocked }));
  const noteItems = notes.items.map((n) => ({ id: n.id, title: n.title, body: n.body, createdAt: n.createdAt.toISOString() }));
  return <JournalClient name={u.displayName} journal={j} bookmarks={bookmarks} worlds={worlds} notes={noteItems} />;
}
