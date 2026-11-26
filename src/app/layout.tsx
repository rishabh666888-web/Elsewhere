import type { Metadata, Viewport } from "next";
import "@fontsource/cormorant-garamond/300.css";
import "@fontsource/cormorant-garamond/300-italic.css";
import "@fontsource/cormorant-garamond/400.css";
import "@fontsource/cormorant-garamond/400-italic.css";
import "@fontsource/cormorant-garamond/500.css";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import { getCurrentUser } from "@/lib/auth";
import { Providers } from "@/components/providers/Providers";
import { ObservatoryNav } from "@/components/nav/ObservatoryNav";

export const metadata: Metadata = {
  title: { default: "ELSEWHERE — The Atlas of Impossible Cities", template: "%s · ELSEWHERE" },
  description: "Not every world was meant to exist. Some are waiting to be discovered. An interactive atlas of one city across three impossible realities.",
};
export const viewport: Viewport = { themeColor: "#080B12", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const u = await getCurrentUser();
  const user = u && { id: u.id, username: u.username, displayName: u.displayName, role: u.role };
  return (
    <html lang="en">
      <body>
        <noscript><style>{`.reveal-word{opacity:1!important;transform:none!important}`}</style></noscript>
        <a href="#main" className="skip-link">Skip to content</a>
        <Providers user={user}>
          <ObservatoryNav />
          <div id="main" tabIndex={-1} className="outline-none">{children}</div>
        </Providers>
      </body>
    </html>
  );
}
