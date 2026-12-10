"use client";

import { useEffect } from "react";
import { LoadError } from "@/components/ui/States";
import { reportError } from "@/lib/errorReport";

/** A sign-in page broke while drawing: say so calmly, report it, offer to try again. */
export default function AuthError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => reportError({ error }), [error]);
  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <LoadError message="Something went wrong on our side, and we’ve been told. Try again in a moment." onRetry={retry} />
    </div>
  );
}
