"use client";
import { useEffect } from "react";

export default function ErrorBoundary({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main id="main" className="page flex min-h-[80dvh] flex-col items-start justify-center">
      <div className="mono text-[#ff9aaa]">Something slipped</div>
      <h1 className="display text-[clamp(2.6rem,8vw,6rem)]">The signal broke up.</h1>
      <p className="dim mt-3 max-w-md">An unexpected error interrupted this page. Your progress is safe.</p>
      {error.digest && <p className="mono dim mt-2">Reference {error.digest}</p>}
      <button className="btn mt-8" onClick={reset} data-cursor="hover">Try again</button>
    </main>
  );
}
