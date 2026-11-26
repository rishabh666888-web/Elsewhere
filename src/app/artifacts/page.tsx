import type { Metadata } from "next";
import { db } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { loadArtifactList } from "@/server/queries";
import { ArtifactCollection } from "@/components/artifacts/ArtifactCollection";

export const metadata: Metadata = { title: "Artifact Collection" };
export const dynamic = "force-dynamic";

export default async function ArtifactsPage() {
  const u = await getCurrentUser();
  const list = await loadArtifactList(db, u?.id ?? null);
  return <ArtifactCollection list={list} signedIn={!!u} />;
}
