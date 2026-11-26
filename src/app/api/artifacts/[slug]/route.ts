import { db } from "@/db";
import { handle, ok } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { loadArtifactDetail } from "@/server/queries";

/** Signed-in: only artifacts you have discovered are revealed. Guests may preview via ?preview=1 (session-only exploration). */
export const GET = handle<{ slug: string }>(async (req, { params }) => {
  const u = await getCurrentUser();
  const preview = new URL(req.url).searchParams.get("preview") === "1";
  return ok(await loadArtifactDetail(db, (await params).slug, u?.id ?? null, preview));
});
