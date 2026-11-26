import { QualityControl } from "@/components/performance-v2/QualityControl";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { SettingsForms } from "@/components/account/SettingsForms";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const u = await getCurrentUser();
  if (!u) redirect("/login?next=/settings");
  return (
    <main id="main" className="page max-w-3xl">
      <div className="mono dim">@{u.username}</div>
      <h1 className="display text-[clamp(2.8rem,8vw,5rem)]">Settings</h1>
      <section className="my-6"><h2 className="mb-2">Visual quality</h2><QualityControl placement="down" /></section>
      <SettingsForms displayName={u.displayName} bio={u.bio ?? ""} email={u.email} />
    </main>
  );
}
