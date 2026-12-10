"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/errorReport";

/** The 404 page notes the address: one that keeps coming up is a broken link somewhere. */
export function ReportNotFound() {
  useEffect(() => {
    reportError({ kind: "notFound", message: window.location.pathname });
  }, []);
  return null;
}
