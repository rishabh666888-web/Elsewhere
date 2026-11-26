import { db } from "@/db";
import { handle, ok } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { loadMysteryList } from "@/server/queries";

export const GET = handle(async () => {
  const u = await getCurrentUser();
  return ok(await loadMysteryList(db, u?.id ?? null));
});
