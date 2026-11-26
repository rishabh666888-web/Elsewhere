import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { loadArtifactDetail } from "@/server/queries";
import { ArtifactViewer } from "@/components/artifacts/ArtifactViewer";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Artifact" };

export default async function ArtifactPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const u = await getCurrentUser();
  const a = await loadArtifactDetail(db, slug, u?.id ?? null).catch(() => null);
  if (!a) notFound();
  return <ArtifactViewer initial={a} signedIn={!!u} />;
}
