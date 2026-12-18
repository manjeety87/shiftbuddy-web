"use client";

import { useEffect, useState } from "react";
import { Buddy } from "@/components/Buddy";
import { Button } from "./Button";

/**
 * How long something has been loading, in steps: "quick" for the first second (most
 * loads end there, so nothing extra shows: no flash), "slow" after 1 s, "very slow"
 * after 6 s. Nielsen: no indicator under ~1 s; past several seconds say what is going on.
 */
export function useLoadingStage(): "quick" | "slow" | "verySlow" {
  const [stage, setStage] = useState<"quick" | "slow" | "verySlow">("quick");
  useEffect(() => {
    const slow = setTimeout(() => setStage("slow"), 1000);
    const verySlow = setTimeout(() => setStage("verySlow"), 6000);
    return () => {
      clearTimeout(slow);
      clearTimeout(verySlow);
    };
  }, []);
  return stage;
}

/** A load failed: say so and offer the way out. Never a bare error line. Buddy looks worried, never cheerful: something went wrong. */
export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <section role="alert" className="surface flex flex-col items-center px-6 py-10 text-center">
      <Buddy mood="worried" size={64} className="mb-2" />
      <p className="max-w-sm text-sm text-pretty text-muted-foreground">{message}</p>
      <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
        Try Again
      </Button>
    </section>
  );
}

/**
 * Placeholder rows while a list loads — the page keeps its shape, nothing jumps when data lands.
 * A load past a second gets Buddy and a word on top of the rows (laid over them, so still nothing moves).
 */
export function SkeletonRows({ rows = 3, className = "h-14" }: { rows?: number; className?: string }) {
  const stage = useLoadingStage();
  return (
    <div aria-busy aria-label="Loading" className="relative flex flex-col gap-2">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className={`animate-pulse rounded-xl bg-muted/50 ${className}`} />
      ))}
      {stage !== "quick" && (
        <div className="absolute inset-0 flex items-center justify-center gap-2.5 transition-opacity duration-300 starting:opacity-0">
          <Buddy mood="loading" size={36} />
          <span className="text-sm text-muted-foreground">{stage === "slow" ? "Loading…" : "Still loading…"}</span>
        </div>
      )}
    </div>
  );
}
