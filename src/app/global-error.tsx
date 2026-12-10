"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/errorReport";

/**
 * The app's outer frame itself broke, so nothing of it can be used here — not its styles
 * or theme. A plain, calm page that follows the device's light or dark setting.
 */
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => reportError({ error }), [error]);

  return (
    <html lang="en">
      <body>
        <title>Something went wrong · ShiftBuddy</title>
        <style>{`
          :root { color-scheme: light dark; --bg: #f4f1ea; --card: #fff; --ink: #24231f; --soft: #6b6a63; --brand: #4f7a5b; }
          @media (prefers-color-scheme: dark) { :root { --bg: #1d1c19; --card: #2a2925; --ink: #f1efe8; --soft: #a8a69d; --brand: #8fbf99; } }
          body { margin: 0; min-height: 100dvh; display: grid; place-items: center; background: var(--bg); color: var(--ink); font-family: system-ui, -apple-system, "Segoe UI", sans-serif; }
          main { max-width: 26rem; padding: 2rem 1.5rem; }
          h1 { font-size: 1.75rem; margin: 0.25rem 0 0.5rem; }
          p { color: var(--soft); line-height: 1.5; margin: 0 0 1.5rem; }
          .brand { color: var(--brand); font-weight: 600; font-size: 0.875rem; }
          .row { display: flex; gap: 0.75rem; flex-wrap: wrap; }
          button, a { font: inherit; font-weight: 600; font-size: 0.9rem; border-radius: 10px; padding: 0.6rem 1rem; cursor: pointer; text-decoration: none; }
          button { background: var(--brand); color: #fff; border: 0; }
          a { color: var(--ink); background: var(--card); border: 1px solid color-mix(in srgb, var(--soft) 30%, transparent); }
        `}</style>
        <main>
          <span className="brand">ShiftBuddy</span>
          <h1>Something went wrong</h1>
          <p>It’s on our side, and we’ve been told. Your shifts are safe — try again, or reload the page.</p>
          <div className="row">
            <button type="button" onClick={() => retry()}>Try again</button>
            <a href="/home">Back to Home</a>
          </div>
        </main>
      </body>
    </html>
  );
}
