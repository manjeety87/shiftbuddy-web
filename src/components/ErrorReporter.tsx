"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/errorReport";

/** Errors nothing caught — a broken click handler, a promise nobody awaited — are reported too. */
export function ErrorReporter() {
  useEffect(() => {
    const onError = (event: ErrorEvent) => reportError({ error: event.error ?? event.message });
    const onRejection = (event: PromiseRejectionEvent) => reportError({ error: event.reason });
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
