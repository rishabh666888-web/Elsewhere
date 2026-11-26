import type { Metadata } from "next";
import { db } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { listCommunityWorlds } from "@/server/community";
import { CollectiveClient } from "@/components/community/CollectiveClient";

export const metadata: Metadata = { title: "The Collective" };
export const dynamic = "force-dynamic";

export default async function CollectivePage() {
  const u = await getCurrentUser();
  const initial = await listCommunityWorlds(db, u?.id ?? null, { page: 1, pageSize: 12, sort: "newest" });
  return <CollectiveClient initial={initial} />;
}
