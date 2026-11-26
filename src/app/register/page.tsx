import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { safeNext } from "@/lib/safe-next";
import { AuthForm } from "@/components/auth/AuthForm";
import { PortalArt } from "@/components/auth/PortalArt";

export const metadata: Metadata = { title: "Create account" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await getCurrentUser()) redirect(next);
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <div className="order-2 min-h-[34vh] lg:order-1 lg:min-h-dvh"><PortalArt quote="Not every world was meant to exist. Some are waiting to be discovered." cite="Inscription above the Last Train Station" /></div>
      <div className="order-1 flex items-center px-[clamp(20px,5vw,72px)] pb-16 pt-[calc(var(--nav-h)+24px)] lg:order-2 lg:py-24"><AuthForm mode="register" next={next} /></div>
    </main>
  );
}
