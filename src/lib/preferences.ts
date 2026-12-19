"use client";

import { useSyncExternalStore } from "react";

// How this browser likes the app laid out. Not account data: it stays in
// localStorage (like the theme), so a shared computer and a phone can differ.
// Which parts of the app are on is account data (lib/features.ts).

const DEFAULTS = {
  /** Home's calendar: one week as columns, or the whole month */
  homeView: "week" as "week" | "month",
  /** The three welcome slides a new account sees once on this browser */
  welcomeSeen: "no" as "no" | "yes",
  /** Home's "Getting started" checklist, until it's done or hidden */
  gettingStarted: "shown" as "shown" | "hidden",
  /** Whether this browser saw the checklist unfinished, and then its "You're all set" (shown once) */
  guideProgress: "none" as "none" | "started" | "celebrated",
  /** Home's next-shift card style (Settings › Customize); an id from features/home/nextShift/styles */
  nextShiftCard: "routeFirst" as string,
  /** Buddy's look (Settings › Customize); an id from components/buddy/styles */
  buddyLook: "stopwatch" as string,
  /** How Buddy shows loading; an id from components/buddy/styles */
  buddyLoading: "sweep" as string,
  /** Whose Buddy that is (a user id): the look is account data, this browser keeps a copy (lib/buddyAccount) */
  buddyOwner: "" as string,
};

type Preferences = typeof DEFAULTS;
type Key = keyof Preferences;

const storageKey = (key: Key) => `shiftbuddy.${key}`;
const listeners = new Set<() => void>();

const read = <K extends Key>(key: K): Preferences[K] => {
  try {
    const saved = localStorage.getItem(storageKey(key));
    // Only values this version knows; anything else (an old or edited entry) falls back
    if (key === "homeView" && (saved === "week" || saved === "month")) return saved as Preferences[K];
    if (key === "welcomeSeen" && (saved === "no" || saved === "yes")) return saved as Preferences[K];
    if (key === "gettingStarted" && (saved === "shown" || saved === "hidden")) return saved as Preferences[K];
    if (key === "guideProgress" && (saved === "none" || saved === "started" || saved === "celebrated")) return saved as Preferences[K];
    // Checked against the styles where it's used (an unknown one falls back there)
    if (key === "nextShiftCard" && saved && /^[a-zA-Z]{1,40}$/.test(saved)) return saved as Preferences[K];
    if ((key === "buddyLook" || key === "buddyLoading") && saved && /^[a-z]{1,20}$/.test(saved)) return saved as Preferences[K];
    if (key === "buddyOwner" && saved && /^[\w-]{1,64}$/.test(saved)) return saved as Preferences[K];
  } catch {
    // Storage blocked (private window): the defaults apply
  }
  return DEFAULTS[key];
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  window.addEventListener("storage", listener); // another tab changed it
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
};

/** The choice outside a component; `asDefault` gives what applies when nothing is saved. */
export const getPreference = <K extends Key>(key: K, asDefault = false): Preferences[K] => (asDefault ? DEFAULTS[key] : read(key));

/** `null` goes back to the default. */
export const setPreference = <K extends Key>(key: K, value: Preferences[K] | null) => {
  try {
    if (value === null) localStorage.removeItem(storageKey(key));
    else localStorage.setItem(storageKey(key), value);
  } catch {
    // Not saved, and so not applied either: the control shows what is really in effect
  }
  listeners.forEach((listener) => listener());
};

/** The saved choice; the default on the server and until one is made. */
export const usePreference = <K extends Key>(key: K): Preferences[K] =>
  useSyncExternalStore(
    subscribe,
    () => read(key),
    () => DEFAULTS[key],
  );

const subscribeToWidth = (query: string) => (listener: () => void) => {
  const media = window.matchMedia(query);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
};

/** True from tablet width up — where the sidebar, tables and calendar boards are drawn. */
export const useIsWide = () => {
  const query = "(min-width: 48rem)";
  return useSyncExternalStore(
    subscribeToWidth(query),
    () => window.matchMedia(query).matches,
    () => true,
  );
};
