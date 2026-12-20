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
          {/* Buddy, worried and still: drawn here in full, since this page can't load the app's styles */}
          <svg aria-hidden width="88" height="88" viewBox="0 0 120 120" style={{ display: "block", marginLeft: -8, marginBottom: 12 }}>
            <rect x="53" y="16" width="14" height="10" rx="3.5" fill="var(--brand)" />
            <circle cx="60" cy="64" r="38" fill="var(--brand)" />
            <circle cx="60" cy="66" r="29" fill="var(--bg)" />
            <ellipse cx="51" cy="62" rx="3.6" ry="4.6" fill="var(--ink)" />
            <ellipse cx="69" cy="62" rx="3.6" ry="4.6" fill="var(--ink)" />
            <path d="M45 57 L54 52 M75 57 L66 52" fill="none" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" />
            <path d="M52 77 Q56 73 60 77 Q64 81 68 77" fill="none" stroke="var(--ink)" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M84 44 Q88 50 84 53 Q80 50 84 44 Z" fill="#457484" />
          </svg>
          <span className="brand">ShiftBuddy</span>
          <h1>Something went wrong</h1>
          <p>It’s on our side, and we’ve been told. Your shifts are safe — try again, or reload the page.</p>
          <div className="row">
            <button type="button" onClick={() => retry()}>Try again</button>
            {/* A plain link on purpose: the app is broken here, so leave by loading the page anew */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/home">Back to Home</a>
          </div>
        </main>
      </body>
    </html>
  );
}
