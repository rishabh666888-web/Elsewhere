import { db } from "@/db";
import { handle, ok } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { loadExperience } from "@/server/experience";

/** Safe current state for this place. Guests receive a server-signed token to hand back with each action. */
export const GET = handle<{ worldSlug: string; locationSlug: string }>(async (req, { params }) => {
  const { worldSlug, locationSlug } = await params;
  const u = await getCurrentUser();
  const token = new URL(req.url).searchParams.get("guestToken") ?? undefined;
  return ok(await loadExperience(db, u && { id: u.id, role: u.role }, worldSlug, locationSlug, token));
});
