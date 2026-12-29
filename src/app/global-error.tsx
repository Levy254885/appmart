"use client";

// Last-resort boundary when the root layout itself fails. Kept dependency-free on purpose.
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", textAlign: "center", padding: "4rem 1rem" }}>
        <h1 style={{ fontSize: "1.25rem" }}>Something went wrong</h1>
        <p style={{ color: "#777" }}>Please try again in a moment.</p>
        <button onClick={reset} style={{ background: "#F47B20", color: "#fff", border: 0, borderRadius: 6, padding: "10px 16px", fontWeight: 700 }}>Try again</button>
      </body>
    </html>
  );
}
