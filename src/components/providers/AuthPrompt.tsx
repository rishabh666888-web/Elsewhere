"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { useApp } from "@/lib/store";
import { MagneticButton } from "@/components/fx/MagneticButton";

/** Shown when a guest tries something that needs an account (saving progress, publishing, liking…). */
export function AuthPrompt() {
  const { open, reason } = useApp((s) => s.authPrompt);
  const close = useApp((s) => s.closeAuthPrompt);
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);
  const next = encodeURIComponent(pathname || "/");

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("a,button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "Tab" && ref.current) {
        const f = ref.current.querySelectorAll<HTMLElement>("a,button");
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); prev?.focus(); };
  }, [open, close]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[80] flex items-end justify-center p-4 sm:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button aria-label="Close" className="absolute inset-0 bg-void/80 backdrop-blur-sm" onClick={close} tabIndex={-1} />
          <motion.div
            ref={ref} role="dialog" aria-modal="true" aria-labelledby="auth-prompt-title"
            className="plate relative w-full max-w-md p-7" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 30, opacity: 0 }} transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}
          >
            <button aria-label="Close dialog" className="absolute right-3 top-3 p-2 dim hover:text-ivory" onClick={close}><X size={18} /></button>
            <div className="mono text-gold">Guest explorer</div>
            <h2 id="auth-prompt-title" className="display mt-2 text-4xl">Keep what you find.</h2>
            <p className="dim mt-3">{reason || "Guests can wander the built-in worlds, but nothing is saved. Create an account and your discoveries, notes and worlds stay with you."}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <MagneticButton href={`/register?next=${next}`} small>Create account</MagneticButton>
              <MagneticButton href={`/login?next=${next}`} small variant="ghost">Sign in</MagneticButton>
            </div>
            <button className="mono dim mt-5 underline-offset-4 hover:underline" onClick={close}>Keep exploring as a guest</button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
