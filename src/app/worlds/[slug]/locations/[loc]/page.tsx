import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { loadLocationPage } from "@/server/queries";
import { LocationClient } from "@/components/world/LocationClient";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string; loc: string }> }): Promise<Metadata> {
  const { loc } = await params;
  return { title: loc.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) };
}

export default async function LocationPageRoute({ params }: { params: Promise<{ slug: string; loc: string }> }) {
  const { slug, loc } = await params;
  const u = await getCurrentUser();
  const data = await loadLocationPage(db, slug, loc, u && { id: u.id, role: u.role });
  if (!data) notFound();
  return <LocationClient data={data} />;
}
