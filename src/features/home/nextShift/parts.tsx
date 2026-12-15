"use client";

import { ChevronRight, Navigation, Route, Timer } from "lucide-react";
import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Spinner } from "@/components/ui/Button";
import { formatTime } from "@/lib/dateUtils";
import { WeatherGlyph } from "../../weather/WeatherSheet";
import { missedLabel, primaryAction, type NextShiftView } from "./model";

// Pieces every card style shares, so the same action looks and reads the same everywhere.

/** Where a part sits: on the theme colour, on a plain card, or on an inverted (high-contrast) card. */
export type Surface = "accent" | "card" | "inverse";

const BUTTON: Record<Surface, string> = {
  // On the theme colour the button is the opposite ink, solid
  accent: "bg-primary-foreground text-primary shadow-[0_1px_2px_rgb(0_0_0/0.14),0_6px_16px_-8px_rgb(0_0_0/0.4)]",
  card: "bg-primary text-primary-foreground shadow-[0_1px_2px_rgb(0_0_0/0.12)] pointer-fine:hover:bg-primary-hover",
  inverse: "bg-primary text-primary-foreground",
};
const QUIET: Record<Surface, string> = {
  accent: "ring-1 ring-primary-foreground/40 ring-inset pointer-fine:hover:bg-primary-well",
  card: "ring-1 ring-border ring-inset pointer-fine:hover:bg-hover",
  inverse: "ring-1 ring-background/50 ring-inset",
};

const ICON = { clock: Timer, route: Route, setup: Navigation, shift: ChevronRight } as const;

/** The card's one loud action (clock in, the route, setting the trip up, the shift's details). */
export function PrimaryButton({ view, surface, short = false, bare = false, className = "" }: { view: NextShiftView; surface: Surface; short?: boolean; bare?: boolean; className?: string }) {
  const action = primaryAction(view);
  if (!action) return null;
  const Icon = ICON[action.kind];
  return (
    <button
      type="button"
      onClick={action.run}
      disabled={view.clockingIn}
      aria-busy={view.clockingIn || undefined}
      aria-label={short ? action.label : undefined}
      className={`group inline-flex h-11 min-w-0 items-center justify-center gap-2 rounded-full px-4.5 text-sm font-bold transition-[scale,box-shadow,background-color,opacity] duration-150 ease-out active:scale-[0.97] disabled:opacity-70 ${BUTTON[surface]} ${className}`}
    >
      {view.clockingIn ? <Spinner className="size-4" /> : !bare && action.kind !== "shift" && <Icon aria-hidden className="size-4.5 shrink-0" />}
      <span className="truncate">{bare && action.kind === "route" ? "Go" : short ? action.short : action.label}</span>
      {action.kind !== "clock" && <ChevronRight aria-hidden className="size-4 shrink-0 transition-transform duration-150 ease-out pointer-fine:group-hover:translate-x-0.5" />}
    </button>
  );
}

/** "Can't make it?" as a second button beside the main one. */
export function MissedButton({ view, surface, className = "" }: { view: NextShiftView; surface: Surface; className?: string }) {
  const label = missedLabel(view);
  if (!label) return null;
  return (
    <button type="button" onClick={view.open.missed} aria-label={label} className={`inline-flex h-11 shrink-0 items-center justify-center rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-[scale,background-color] duration-150 ease-out active:scale-[0.97] ${QUIET[surface]} ${className}`}>
      {label === "Can’t make it?" ? "Can’t go" : "Didn’t go"}
    </button>
  );
}

/** "Can't make it?" as a quiet link, where a second button would be too loud. */
export function MissedLink({ view, className = "" }: { view: NextShiftView; className?: string }) {
  const label = missedLabel(view);
  if (!label) return null;
  return (
    <button type="button" onClick={view.open.missed} className={`rounded-md py-1 text-sm font-semibold underline underline-offset-2 ${className}`}>
      {label}
    </button>
  );
}

/** The weather at the start; opens the forecast and what to wear. */
export function WeatherPill({ view, className = "" }: { view: NextShiftView; className?: string }) {
  if (!view.weather) return null;
  return (
    <button
      type="button"
      onClick={view.open.weather}
      aria-label={`${view.weather.degrees}, ${view.weather.label}. Opens the weather for this shift`}
      className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-bold tabular-nums transition-[scale] duration-150 ease-out active:scale-95 ${className}`}
    >
      <WeatherGlyph hour={view.weather.hour} className="size-4.5" />
      {view.weather.degrees}
    </button>
  );
}

/** "9:00 AM – 5:00 PM" */
export const times = (view: NextShiftView) => `${formatTime(view.start)} – ${formatTime(view.end)}`;
/** The times, with the day in front unless it's today ("Tomorrow · 9:00 AM – 5:00 PM"): no card leaves a later shift looking like today's */
export const span = (view: NextShiftView) => (view.day === "Today" ? times(view) : `${view.day} · ${times(view)}`);

/**
 * Slide to act: the knob follows the finger 1:1 and lets go back to the start unless it
 * reached the end. A real button underneath — Enter or Space acts at once, and a screen
 * reader hears the action's name — so nobody depends on dragging.
 */
export function SlideButton({ view }: { view: NextShiftView }) {
  const action = primaryAction(view);
  const track = useRef<HTMLButtonElement>(null);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const grab = useRef<{ x: number; max: number } | null>(null);
  if (!action) return null;

  const down = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const width = track.current?.getBoundingClientRect().width ?? 0;
    grab.current = { x: event.clientX - offset, max: Math.max(0, width - 52) };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  };
  const move = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!grab.current) return;
    setOffset(Math.min(grab.current.max, Math.max(0, event.clientX - grab.current.x)));
  };
  const up = () => {
    if (!grab.current) return;
    const done = offset >= grab.current.max * 0.85;
    grab.current = null;
    setDragging(false);
    setOffset(0);
    if (done) action.run();
  };

  return (
    <button
      ref={track}
      type="button"
      aria-label={action.label}
      onKeyDown={(event) => (event.key === "Enter" || event.key === " ") && (event.preventDefault(), action.run())}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onClick={(event) => event.detail === 0 && action.run()} // keyboard "click" only; pointers slide
      className="relative flex h-13 w-full touch-none items-center rounded-full bg-muted p-1 select-none"
    >
      <span
        aria-hidden
        className={`relative z-10 flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_1px_3px_rgb(0_0_0/0.25)] ${dragging ? "" : "transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]"}`}
        style={{ transform: `translateX(${offset}px)` }}
      >
        <ChevronRight className="size-5" />
      </span>
      <span aria-hidden className="absolute inset-0 flex items-center justify-center pl-10 text-sm font-semibold text-muted-foreground">
        Slide to {action.label.charAt(0).toLowerCase()}
        {action.label.slice(1)}
      </span>
    </button>
  );
}
