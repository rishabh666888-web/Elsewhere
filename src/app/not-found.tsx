import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="page flex min-h-[80dvh] flex-col items-start justify-center">
      <div className="mono" style={{ color: "var(--color-gold)" }}>Error 404 · Off the map</div>
      <h1 className="display text-[clamp(3rem,10vw,8rem)]">Nothing here.</h1>
      <p className="dim mt-3 max-w-md">This place isn&apos;t on any chart of Meridian. It may be hidden, unpublished, or never to have existed.</p>
      <div className="mt-8 flex gap-3"><Link href="/atlas" className="btn" data-cursor="hover">Return to the Atlas</Link><Link href="/" className="btn btn-ghost" data-cursor="hover">Home</Link></div>
    </main>
  );
}
