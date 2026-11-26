import type { Metadata } from "next";
import { db } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { loadAtlas } from "@/server/queries";
import { AtlasClient } from "@/components/world/AtlasClient";

export const metadata: Metadata = { title: "The Atlas" };
export const dynamic = "force-dynamic";

export default async function AtlasPage({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const u = await getCurrentUser();
  const worlds = await loadAtlas(db, u && { id: u.id, role: u.role });
  const { r } = await searchParams;
  return <AtlasClient worlds={worlds} initialReality={r} />;
}
