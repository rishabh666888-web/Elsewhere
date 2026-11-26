import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { listReports } from "@/server/admin";
import { AdminReports } from "@/components/account/AdminReports";

export const metadata: Metadata = { title: "Moderation" };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const u = await getCurrentUser();
  if (!u) redirect("/login?next=/admin");
  if (u.role !== "ADMIN") notFound();
  const rows = await listReports(db, "OPEN");
  const reports = rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
  return (
    <main id="main" className="page max-w-4xl">
      <div className="mono dim">Registry</div>
      <h1 className="display text-[clamp(2.8rem,8vw,5rem)]">Moderation</h1>
      <AdminReports initial={reports} />
    </main>
  );
}
