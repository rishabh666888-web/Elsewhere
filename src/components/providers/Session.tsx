"use client";
import { createContext, useContext } from "react";

export type ClientUser = { id: string; username: string; displayName: string; role: "USER" | "ADMIN" } | null;
const Ctx = createContext<ClientUser>(null);
export const SessionProvider = ({ user, children }: { user: ClientUser; children: React.ReactNode }) => <Ctx.Provider value={user}>{children}</Ctx.Provider>;
export const useUser = () => useContext(Ctx);
