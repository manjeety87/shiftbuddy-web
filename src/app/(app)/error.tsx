"use client";

import { useEffect } from "react";
import { LoadError } from "@/components/ui/States";
import { reportError } from "@/lib/errorReport";

/**
 * A page broke while drawing. The sidebar and tab bar stay (this sits inside the
 * shell), so the rest of the app is still one click away; "Try Again" redraws
 * just this page.
 */
export default function PageError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => reportError({ error }), [error]);
  return (
    <div className="mx-auto max-w-md py-16">
      <LoadError message="Something went wrong showing this page, and we’ve been told. Your shifts are safe — try again, or open another page." onRetry={retry} />
    </div>
  );
}
