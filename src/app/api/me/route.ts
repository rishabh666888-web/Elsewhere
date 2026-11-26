import { db } from "@/db";
import { handle, ok, readBody } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { profileSchema } from "@/lib/validation";
import { updateProfile } from "@/server/accounts";

export const PATCH = handle(async (req) => {
  const u = await requireUser();
  const input = await readBody(req, profileSchema);
  await updateProfile(db, u.id, input);
  return ok(input);
});
