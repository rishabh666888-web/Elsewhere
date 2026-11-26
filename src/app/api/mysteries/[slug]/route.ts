import { db } from "@/db";
import { handle, ok } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { loadMysteryState } from "@/server/queries";

export const GET = handle<{ slug: string }>(async (_req, { params }) => {
  const u = await getCurrentUser();
  return ok(await loadMysteryState(db, u?.id ?? null, (await params).slug));
});
