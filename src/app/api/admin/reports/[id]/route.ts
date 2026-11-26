import { db } from "@/db";
import { handle, ok, readBody } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { adminReportActionSchema } from "@/lib/validation";
import { resolveReport } from "@/server/admin";

export const POST = handle<{ id: string }>(async (req, { params }) => {
  await requireAdmin();
  const { action } = await readBody(req, adminReportActionSchema);
  return ok(await resolveReport(db, (await params).id, action));
});
