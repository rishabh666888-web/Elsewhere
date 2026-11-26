"use client";
import Link from "next/link";
import { useRef } from "react";
import { REALITY_META, worldVars, type Reality } from "@/lib/realities";
import { useUser } from "@/components/providers/Session";
import { usePrefersReducedMotion } from "@/components/fx/useReducedMotion";
import { EnterButton } from "./EnterButton";
import { useInView, useScrollProgress } from "./fx";
import s from "./landing.module.css";

const BEYOND = [
  { href: "/artifacts", label: "Artifacts", note: "Objects that should not exist", bearing: "E 02.031" },
  { href: "/mysteries", label: "Mysteries", note: "Three open investigations", bearing: "S 03.170" },
  { href: "/journal", label: "Explorer’s Journal", note: "Your field notebook", bearing: "W 17.317" },
  { href: "/creator", label: "World Creator", note: "Draw a reality of your own", bearing: "N 31.700" },
  { href: "/collective", label: "The Collective", note: "Worlds from other explorers", bearing: "E 71.317" },
];

/** Beat 6. The door opens as you arrive; Enter Elsewhere crosses into the threshold, and every other destination is one clear link away. */
export function Invitation({ reality }: { reality: Reality }) {
  const reduced = usePrefersReducedMotion();
  const user = useUser();
  const root = useRef<HTMLElement>(null);
  const pal = REALITY_META[reality].palette;
  useScrollProgress(root, "through", !reduced);
  useInView(root, "100px");
  return (
    <section ref={root} aria-labelledby="inv-h" className={s.invite} style={worldVars(pal)}>
      <div aria-hidden className={s.door}>
        <svg viewBox="0 0 1000 1000">
          {[470, 380, 290].map((r, i) => <circle key={r} cx="500" cy="500" r={r} fill="none" stroke={i === 1 ? "var(--color-gold)" : "var(--w-accent)"} strokeOpacity={0.5 - i * 0.1} strokeDasharray={i === 1 ? "2 14" : undefined} className={i % 2 ? s.ringRev : s.ringSlow} />)}
        </svg>
        <i className={s.doorGlow} />
      </div>
      <div className={s.inviteBody}>
        <h2 id="inv-h" className={s.h2Big}>The door is open.</h2>
        <p className={s.secLede}>No account is needed to look. You will need one to be remembered.</p>
        <div className={s.ctas}>
          <EnterButton href="/enter" tint={pal.accent} label="Entering Meridian">Enter Elsewhere</EnterButton>
          <EnterButton href="/atlas" ghost>Explore the Atlas</EnterButton>
        </div>
        <p className={s.account}>{user ? <>Welcome back, {user.displayName}. <Link href="/journal" className={s.underline}>Open your journal</Link></> : <Link href="/register" className={s.underline}>Create an account</Link>}</p>
      </div>
      <nav aria-label="More of Elsewhere" className={s.beyond}>
        <h3 className={s.beyondH}>Beyond the Atlas</h3>
        <ul>{BEYOND.map((b) => (
          <li key={b.href}><Link href={b.href} data-cursor="hover"><span className={s.beyondName}>{b.label}</span><span className={s.beyondNote}>{b.note}</span><span className={s.beyondBearing}>{b.bearing}</span></Link></li>
        ))}</ul>
      </nav>
    </section>
  );
}
