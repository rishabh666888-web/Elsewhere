import { z } from "zod";
import { db } from "@/db";
import { handle, ok, readQuery } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { listReports } from "@/server/admin";

export const GET = handle(async (req) => {
  await requireAdmin();
  const { status } = readQuery(req, z.object({ status: z.enum(["OPEN", "DISMISSED", "ACTIONED"]).optional().default("OPEN") }));
  return ok(await listReports(db, status));
});
