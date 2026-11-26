import { handle, ok } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";

export const GET = handle(async () => {
  const u = await getCurrentUser();
  return ok({ user: u && { id: u.id, username: u.username, displayName: u.displayName, role: u.role } });
});
