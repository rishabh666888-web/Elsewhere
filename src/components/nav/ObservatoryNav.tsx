"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Compass, Gem, Search, BookOpen, Volume2, VolumeX, X, UserRound } from "lucide-react";
import { useUser } from "@/components/providers/Session";
import { useAudio } from "@/components/providers/Audio";
import { usePortal } from "@/components/providers/PortalTransition";
import { api } from "@/lib/client-api";
import { useApp } from "@/lib/store";

const INDEX = [
  { href: "/atlas", label: "The Atlas", note: "Cross between realities", bearing: "N 41.317" },
  { href: "/artifacts", label: "Artifacts", note: "Objects that should not exist", bearing: "E 02.031" },
  { href: "/mysteries", label: "Mysteries", note: "Three open investigations", bearing: "S 03.170" },
  { href: "/journal", label: "Explorer’s Journal", note: "Your field notebook", bearing: "W 17.317" },
  { href: "/creator", label: "World Creator", note: "Draw a reality of your own", bearing: "N 31.700" },
  { href: "/collective", label: "The Collective", note: "Worlds from other explorers", bearing: "E 71.317" },
];

export function ObservatoryNav() {
  const pathname = usePathname();
  const user = useUser();
  const router = useRouter();
  const { travel } = usePortal();
  const audio = useAudio();
  const toast = useApp((s) => s.toast);
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const isLanding = pathname === "/";

  // eslint-disable-next-line react-hooks/set-state-in-effect -- mount-time sync of client-only state (storage / pathname)
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40);
    on(); window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLElement>("a,button")?.focus();
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); trigger.current?.focus(); }
      if (e.key === "Tab" && panel.current) {
        const f = Array.from(panel.current.querySelectorAll<HTMLElement>("a,button:not([disabled])"));
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open]);

  const logout = async () => {
    try { await api("/api/auth/logout", { method: "POST", body: {} }); toast({ kind: "info", title: "Signed out" }); router.push("/"); router.refresh(); }
    catch { toast({ kind: "error", title: "Couldn’t sign out", body: "Try again in a moment." }); }
  };

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 flex h-[var(--nav-h)] items-center justify-between px-[clamp(16px,3vw,40px)] transition-colors duration-500 ${scrolled && !isLanding ? "bg-void/70 backdrop-blur-md" : ""}`}
      >
        <Link href="/" className="group flex items-baseline gap-3" aria-label="ELSEWHERE, home">
          <span className="display-i text-[1.7rem] leading-none tracking-wide">Elsewhere</span>
          <span className="mono dim hidden sm:inline transition-colors group-hover:text-cyan">41.317°N · 02.031°E</span>
        </Link>

        <div className="flex items-center gap-1 sm:gap-3">
          <button
            onClick={audio.toggle}
            aria-label={audio.enabled ? "Mute immersive sound" : audio.preference === "on" ? "Resume immersive sound" : "Enable immersive sound"}
            title={audio.enabled ? "Sound on. Click to mute" : audio.preference === "on" ? "Sound is paused. Click to resume" : "Sound is off. Click to enable"}
            className="relative flex h-11 w-11 items-center justify-center transition-colors hover:text-cyan" data-cursor="hover"
          >
            {audio.enabled ? <Volume2 size={19} aria-hidden /> : <VolumeX size={19} aria-hidden />}
            {!audio.enabled && audio.preference === "on" && <span aria-hidden className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-gold" />}
          </button>
          {audio.enabled && (
            <label className="hidden items-center gap-2 sm:flex">
              <span className="sr-only">Sound volume</span>
              <input type="range" min={0.05} max={1} step={0.05} value={audio.volume} onChange={(e) => audio.setVolume(Number(e.target.value))} className="w-20" />
            </label>
          )}
          {user ? (
            <Link href="/journal" className="hidden items-center gap-2 px-3 py-2 transition-colors hover:text-cyan md:flex" data-cursor="hover">
              <UserRound size={17} aria-hidden /><span className="mono">{user.displayName}</span>
            </Link>
          ) : (
            <Link href="/login" className="mono hidden px-3 py-2 transition-colors hover:text-cyan md:inline-block" data-cursor="hover">Sign in</Link>
          )}
          <button
            ref={trigger} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="index-panel" aria-label={open ? "Close index" : "Open index"}
            className="group relative flex h-14 w-14 items-center justify-center" data-cursor="hover"
          >
            <svg viewBox="0 0 56 56" className="absolute inset-0 h-full w-full" aria-hidden>
              <circle cx="28" cy="28" r="26" fill="rgba(8,11,18,.6)" stroke="rgba(241,237,227,.35)" />
              <g style={{ transformOrigin: "28px 28px", animation: "spin 40s linear infinite" }}>
                {Array.from({ length: 36 }, (_, i) => (
                  <line key={i} x1="28" y1="3" x2="28" y2={i % 9 === 0 ? 9 : 6} stroke={i % 9 === 0 ? "#7fe7eb" : "rgba(241,237,227,.5)"} strokeWidth="1" transform={`rotate(${i * 10} 28 28)`} />
                ))}
              </g>
            </svg>
            <span className="relative">{open ? <X size={18} /> : <Compass size={20} className="transition-transform duration-700 group-hover:rotate-[135deg]" />}</span>
          </button>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            id="index-panel" ref={panel} role="dialog" aria-modal="true" aria-label="Site index"
            className="fixed inset-0 z-[60] overflow-y-auto bg-void/95 backdrop-blur-xl"
            initial={{ clipPath: "circle(0% at calc(100% - 52px) 40px)" }} animate={{ clipPath: "circle(150% at calc(100% - 52px) 40px)" }} exit={{ clipPath: "circle(0% at calc(100% - 52px) 40px)" }}
            transition={{ duration: 0.7, ease: [0.76, 0, 0.24, 1] }}
          >
            <svg aria-hidden viewBox="0 0 800 800" className="pointer-events-none absolute -right-40 top-1/2 h-[120vmin] w-[120vmin] -translate-y-1/2 opacity-[.16]">
              {[380, 300, 220, 140].map((r, i) => (
                <circle key={r} cx="400" cy="400" r={r} fill="none" stroke="#7fe7eb" strokeWidth="1" strokeDasharray={i % 2 ? "3 9" : "none"} style={{ transformOrigin: "400px 400px", animation: `${i % 2 ? "spin" : "spin-r"} ${60 + i * 25}s linear infinite` }} />
              ))}
              <line x1="0" y1="400" x2="800" y2="400" stroke="#d8b879" strokeWidth=".6" /><line x1="400" y1="0" x2="400" y2="800" stroke="#d8b879" strokeWidth=".6" />
            </svg>
            <nav aria-label="Primary" className="relative mx-auto flex min-h-full max-w-5xl flex-col justify-center gap-1 px-[clamp(20px,5vw,64px)] pb-24 pt-28">
              {INDEX.map((it, i) => (
                <motion.div key={it.href} initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25 + i * 0.05, duration: 0.5 }}>
                  <a
                    href={it.href}
                    onClick={(e) => { e.preventDefault(); setOpen(false); travel(it.href); }}
                    aria-current={pathname.startsWith(it.href) ? "page" : undefined}
                    className="group flex items-baseline justify-between gap-6 border-b border-ivory/10 py-3 sm:py-4" data-cursor="hover"
                  >
                    <span className="display text-[clamp(2.2rem,7vw,5rem)] transition-transform duration-500 group-hover:translate-x-3 group-focus-visible:translate-x-3 group-aria-[current=page]:text-cyan">{it.label}</span>
                    <span className="hidden text-right sm:block"><span className="mono block text-gold">{it.bearing}</span><span className="dim text-sm">{it.note}</span></span>
                  </a>
                </motion.div>
              ))}
              <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3">
                {user ? (
                  <>
                    <Link href={`/explorers/${user.username}`} className="mono hover:text-cyan">Public profile</Link>
                    <Link href="/settings" className="mono hover:text-cyan">Settings</Link>
                    {user.role === "ADMIN" && <Link href="/admin" className="mono text-gold hover:text-cyan">Moderation</Link>}
                    <button onClick={logout} className="mono hover:text-cyan">Sign out</button>
                  </>
                ) : (
                  <>
                    <Link href="/login" className="mono hover:text-cyan">Sign in</Link>
                    <Link href="/register" className="mono hover:text-cyan">Create account</Link>
                  </>
                )}
                <Link href="/enter" className="mono dim hover:text-cyan">The threshold</Link>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>

      <QuickBar pathname={pathname} />
    </>
  );
}

const QUICK = [
  { href: "/atlas", label: "Atlas", Icon: Compass },
  { href: "/artifacts", label: "Artifacts", Icon: Gem },
  { href: "/mysteries", label: "Mysteries", Icon: Search },
  { href: "/journal", label: "Journal", Icon: BookOpen },
];

function QuickBar({ pathname }: { pathname: string }) {
  const { travel } = usePortal();
  if (pathname === "/" || pathname === "/enter" || pathname === "/login" || pathname === "/register") return null;
  return (
    <nav aria-label="Quick navigation" className="fixed inset-x-0 bottom-0 z-50 flex h-16 items-stretch border-t border-ivory/10 bg-void/85 backdrop-blur-md md:hidden">
      {QUICK.map(({ href, label, Icon }) => {
        const active = pathname.startsWith(href);
        return (
          <a key={href} href={href} onClick={(e) => { e.preventDefault(); travel(href); }} aria-current={active ? "page" : undefined}
            className={`relative flex flex-1 flex-col items-center justify-center gap-0.5 text-[0.68rem] ${active ? "text-cyan" : "dim"}`}>
            <Icon size={20} aria-hidden />{label}
            {active && <span className="absolute top-0 h-px w-10 bg-cyan" />}
          </a>
        );
      })}
    </nav>
  );
}
