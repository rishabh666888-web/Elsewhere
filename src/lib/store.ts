"use client";
import { create } from "zustand";
import type { Reality } from "./realities";

export type Toast = { id: number; kind: "info" | "success" | "error" | "achievement" | "discovery"; title: string; body?: string };

type State = {
  reality: Reality;
  setReality: (r: Reality) => void;
  /** Guest exploration lives only in memory: it is intentionally lost on reload. */
  guestVisited: string[];
  guestFound: string[];
  guestVisit: (key: string) => void;
  guestFind: (slug: string) => void;
  authPrompt: { open: boolean; reason: string };
  openAuthPrompt: (reason: string) => void;
  closeAuthPrompt: () => void;
  toasts: Toast[];
  toast: (t: Omit<Toast, "id">) => void;
  dismissToast: (id: number) => void;
};

let nextId = 1;

export const useApp = create<State>((set) => ({
  reality: "nocturne",
  setReality: (reality) => set({ reality }),
  guestVisited: [],
  guestFound: [],
  guestVisit: (key) => set((s) => (s.guestVisited.includes(key) ? s : { guestVisited: [...s.guestVisited, key] })),
  guestFind: (slug) => set((s) => (s.guestFound.includes(slug) ? s : { guestFound: [...s.guestFound, slug] })),
  authPrompt: { open: false, reason: "" },
  openAuthPrompt: (reason) => set({ authPrompt: { open: true, reason } }),
  closeAuthPrompt: () => set({ authPrompt: { open: false, reason: "" } }),
  toasts: [],
  toast: (t) => set((s) => ({ toasts: [...s.toasts.slice(-3), { ...t, id: nextId++ }] })),
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),
}));

export function useAnnounceAchievements() {
  const toast = useApp((s) => s.toast);
  return (list: { name: string; description: string }[] | undefined) =>
    list?.forEach((a) => toast({ kind: "achievement", title: a.name, body: a.description }));
}
