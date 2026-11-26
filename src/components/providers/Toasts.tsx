"use client";
import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Award, CircleAlert, Sparkles, X, Info, CheckCircle2 } from "lucide-react";
import { useApp, type Toast } from "@/lib/store";

const ICON = { info: Info, success: CheckCircle2, error: CircleAlert, achievement: Award, discovery: Sparkles } as const;

function Item({ t }: { t: Toast }) {
  const dismiss = useApp((s) => s.dismissToast);
  useEffect(() => {
    const id = setTimeout(() => dismiss(t.id), t.kind === "achievement" ? 6500 : 4800);
    return () => clearTimeout(id);
  }, [t.id, t.kind, dismiss]);
  const Icon = ICON[t.kind];
  const gold = t.kind === "achievement" || t.kind === "discovery";
  return (
    <motion.li
      layout initial={{ opacity: 0, x: -30, filter: "blur(6px)" }} animate={{ opacity: 1, x: 0, filter: "blur(0px)" }} exit={{ opacity: 0, x: -20 }}
      transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}
      className="plate pointer-events-auto flex w-[min(92vw,360px)] items-start gap-3 p-4 pr-10"
      style={gold ? ({ "--w-primary": "#d8b879" } as React.CSSProperties) : t.kind === "error" ? ({ "--w-primary": "#ff6b81" } as React.CSSProperties) : undefined}
    >
      <span className={`mt-0.5 ${gold ? "text-gold" : t.kind === "error" ? "text-[#ff6b81]" : "text-cyan"}`}><Icon size={20} aria-hidden /></span>
      <div className="min-w-0">
        {t.kind === "achievement" && <div className="mono text-gold">Milestone reached</div>}
        <div className={t.kind === "achievement" ? "display text-2xl" : "font-medium"}>{t.title}</div>
        {t.body && <p className="dim text-sm mt-0.5">{t.body}</p>}
      </div>
      <button aria-label="Dismiss notification" className="absolute right-2 top-2 p-2 dim hover:text-ivory" onClick={() => dismiss(t.id)}><X size={14} /></button>
    </motion.li>
  );
}

export function Toasts() {
  const toasts = useApp((s) => s.toasts);
  return (
    <ul role="status" aria-live="polite" className="pointer-events-none fixed bottom-[calc(16px+var(--quickbar-h))] left-4 z-[70] m-0 flex list-none flex-col gap-2 p-0">
      <AnimatePresence initial={false}>{toasts.map((t) => <Item key={t.id} t={t} />)}</AnimatePresence>
    </ul>
  );
}
