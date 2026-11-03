"use client";

/**
 * Last resort when the root layout itself fails. It replaces the whole
 * document, so it can't rely on the app's fonts, styles or components.
 */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
          background: "#fafaf9",
          color: "#1c1917",
          textAlign: "center",
          padding: "24px",
        }}
      >
        <main>
          <h1 style={{ fontSize: "1.5rem", margin: "0 0 12px" }}>Something went wrong</h1>
          <p style={{ margin: "0 0 20px", lineHeight: 1.6 }}>
            Please try again. If it keeps happening, call the practice at{" "}
            <a href="tel:+19546483977">(954) 648-3977</a>.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              font: "inherit",
              padding: "10px 18px",
              borderRadius: "12px",
              border: "none",
              background: "#d14415",
              color: "#fff",
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
