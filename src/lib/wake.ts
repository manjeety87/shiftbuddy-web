import { useSyncExternalStore } from "react";

// The free server sleeps after 15 quiet minutes and takes up to a minute to wake. Until it
// has answered once, every request waits here for /api/health to answer — then goes out
// once — instead of failing with "can't reach ShiftBuddy". After ~3 s of waiting, the
// WakeBanner says what's happening.

const BANNER_AFTER_MS = 3000;
const GIVE_UP_AFTER_MS = 70000;
const ATTEMPT_TIMEOUT_MS = 25000;
const PAUSES_MS = [0, 1000, 2000, 3000, 5000];

let awake = false;
let waking: Promise<void> | null = null;
let waiting = false;
const listeners = new Set<() => void>();
const setWaiting = (value: boolean) => {
  waiting = value;
  listeners.forEach((listener) => listener());
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The server answered: requests go straight out from now on. */
export const markAwake = () => {
  awake = true;
};

/** A request got no answer: the next ones wait for the server again. */
export const markAsleep = () => {
  awake = false;
};

/** Resolves once the server answers (or after ~70 s, so the request can fail with its own message). */
export const ensureAwake = (): Promise<void> => {
  if (awake || typeof window === "undefined") return Promise.resolve();
  waking ??= (async () => {
    const started = Date.now();
    const banner = setTimeout(() => setWaiting(true), BANNER_AFTER_MS);
    try {
      for (let attempt = 0; Date.now() - started < GIVE_UP_AFTER_MS; attempt++) {
        await sleep(PAUSES_MS[Math.min(attempt, PAUSES_MS.length - 1)]);
        try {
          const response = await fetch("/api/health", { cache: "no-store", signal: AbortSignal.timeout(ATTEMPT_TIMEOUT_MS) });
          if (response.ok) {
            awake = true;
            return;
          }
        } catch {
          // Still waking (or offline): try again
        }
      }
    } finally {
      clearTimeout(banner);
      setWaiting(false);
      waking = null;
    }
  })();
  return waking;
};

/** True while a request has waited more than ~3 s for the server to wake. */
export const useWaking = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => waiting,
    () => false
  );
