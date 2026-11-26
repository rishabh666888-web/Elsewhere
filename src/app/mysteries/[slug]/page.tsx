import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { loadMysteryState } from "@/server/queries";
import { EvidenceBoard } from "@/components/mystery/EvidenceBoard";

export const metadata: Metadata = { title: "Mystery" };
export const dynamic = "force-dynamic";

export default async function MysteryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const u = await getCurrentUser();
  const state = await loadMysteryState(db, u?.id ?? null, slug).catch(() => null);
  if (!state) notFound();
  return <EvidenceBoard state={state} signedIn={!!u} />;
}
