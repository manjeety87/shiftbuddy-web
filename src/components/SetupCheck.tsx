"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import { useServerTrouble } from "@/lib/api";

// Development only (Providers mounts it then): when the API can't be reached or
// isn't healthy, a toast says what's wrong and how to fix it, instead of a log in
// that "doesn't work". It checks on load and again whenever a call fails oddly.

interface Problem {
  title: string;
  fix: string;
}

const TOAST_ID = "setup-check";
const MIN_GAP_MS = 5000; // a page fires several calls at once; one check covers them

let shown = false;
let lastRun = 0;

const check = async (force = false) => {
  if (!force && Date.now() - lastRun < MIN_GAP_MS) return;
  lastRun = Date.now();

  let problems: Problem[];
  try {
    const response = await fetch("/api/setup-check", { cache: "no-store" });
    problems = (await response.json()).problems;
  } catch {
    return; // this site's own server is down: the page says so itself
  }

  if (!problems.length) {
    if (shown) toast.success("Setup fixed — ShiftBuddy is connected", { id: TOAST_ID, duration: 3500 });
    shown = false;
    return;
  }

  shown = true;
  problems.forEach(({ title, fix }) => console.error(`ShiftBuddy setup: ${title}\nFix: ${fix}`));
  const [first, ...rest] = problems;
  toast.error(first.title, {
    id: TOAST_ID,
    duration: Infinity,
    description: (
      <span className="block text-pretty">
        <strong className="font-semibold">Fix:</strong> {first.fix}
        {rest.length > 0 && <span className="mt-1 block opacity-80">+ {rest.length} more — see the browser console or the npm run dev terminal.</span>}
      </span>
    ),
    action: { label: "Check again", onClick: () => void check(true) },
  });
};

export function SetupCheck() {
  useEffect(() => {
    void check(true);
  }, []);

  useServerTrouble(() => void check());

  return null;
}
