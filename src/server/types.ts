import type { DB } from "@/db";

export type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];
export type Executor = DB | Tx;
export type Viewer = { id: string; role: "USER" | "ADMIN" } | null;
