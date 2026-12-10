"use client";

import { useEffect } from "react";
import { ensureAwake, useWaking } from "@/lib/wake";

/**
 * "Waking up ShiftBuddy…" while the free server starts (up to a minute after a quiet
 * spell), instead of an error. Opening the app starts the wake-up at once, while the page draws.
 */
export function WakeBanner() {
  const waking = useWaking();
  useEffect(() => {
    void ensureAwake();
  }, []);

  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex justify-center px-4">
      {waking && (
        <p role="status" className="flex items-center gap-2.5 rounded-2xl bg-card px-4 py-2 text-sm text-foreground shadow-pop">
          <span aria-hidden className="size-2 animate-pulse rounded-full bg-primary motion-reduce:animate-none" />
          Waking up ShiftBuddy… this can take a minute.
        </p>
      )}
    </div>
  );
}
