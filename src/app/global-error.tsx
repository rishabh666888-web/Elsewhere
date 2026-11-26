"use client";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ background: "#080b12", color: "#f1ede3", fontFamily: "system-ui", display: "grid", placeItems: "center", minHeight: "100dvh", margin: 0 }}>
        <div style={{ textAlign: "center", padding: 24 }}>
          <h1 style={{ fontWeight: 300, fontSize: "2.4rem" }}>ELSEWHERE is unreachable.</h1>
          <p style={{ opacity: 0.7 }}>Something went wrong loading the application.</p>
          <button onClick={reset} style={{ marginTop: 16, padding: "12px 24px", background: "#7fe7eb", border: 0, cursor: "pointer" }}>Reload</button>
        </div>
      </body>
    </html>
  );
}
