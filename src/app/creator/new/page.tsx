import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { BLANK, WorldCreator } from "@/components/creator/WorldCreator";

export const metadata: Metadata = { title: "Create a World" };
export const dynamic = "force-dynamic";

export default async function NewWorld() {
  const u = await getCurrentUser();
  if (!u) redirect("/login?next=/creator/new");
  return <WorldCreator initial={BLANK} />;
}
