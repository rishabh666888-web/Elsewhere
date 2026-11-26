"use client";
import { SessionProvider, type ClientUser } from "./Session";
import { PortalProvider } from "./PortalTransition";
import { AudioProvider } from "./Audio";
import { Cursor } from "./Cursor";
import { Toasts } from "./Toasts";
import { AuthPrompt } from "./AuthPrompt";

export function Providers({ user, children }: { user: ClientUser; children: React.ReactNode }) {
  return (
    <SessionProvider user={user}>
      <AudioProvider>
        <PortalProvider>
          {children}
          <Toasts />
          <AuthPrompt />
          <Cursor />
        </PortalProvider>
      </AudioProvider>
    </SessionProvider>
  );
}
