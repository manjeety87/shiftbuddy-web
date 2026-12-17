"use client";

import { useRef, useState } from "react";
import { formatTime } from "@/lib/dateUtils";
import { headline, missedLabel, primaryAction, type NextShiftView } from "./model";
import { MissedButton, MissedLink, PrimaryButton, span, times } from "./parts";

// Options 21–30 of the next-shift card: time in other shapes (a clock, a gauge, a
// stepper), as a message, as pages, docked to the bottom, as a poster, as chips, as a
// calendar event, and for two-job days. Same view, same actions as the first eleven.

export type CardProps = { view: NextShiftView; preview?: boolean };

const ACCENT = "rounded-[1.25rem] bg-primary text-primary-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.16),0_1px_2px_rgb(0_0_0/0.12),0_12px_32px_-16px_rgb(0_0_0/0.35)] **:focus-visible:outline-primary-foreground";
const CARD = "surface rounded-[1.25rem]";
const BIG = "font-bold leading-none tracking-tight tabular-nums whitespace-nowrap";
const noMeridiem = (iso: string) => formatTime(iso).replace(/ (AM|PM)$/, "");
const meridiem = (iso: string) => formatTime(iso).match(/(AM|PM)$/)?.[1] ?? "";
const weatherBit = (view: NextShiftView) => (view.weather ? ` · ${view.weather.degrees}` : "");

/** Minutes past 12 (0–719) as an angle on a clock face, 12 o'clock at the top. */
const clockAngle = (iso: string) => {
  const date = new Date(iso);
  return (((date.getHours() % 12) * 60 + date.getMinutes()) / 720) * 2 * Math.PI;
};
const onDial = (angle: number, radius: number) => ({ x: 64 + radius * Math.sin(angle), y: 64 - radius * Math.cos(angle) });

/** 21 · Clock face: the arc between now and the leave time, on a real clock. */
export function ClockFace({ view }: CardProps) {
  const lead = headline(view);
  const target = lead.time;
  const from = clockAngle(view.now);
  let to = clockAngle(target);
  if (to < from) to += 2 * Math.PI;
  const spansLess = to - from < 2 * Math.PI && Date.parse(target) - Date.parse(view.now) < 12 * 3600e3 && Date.parse(target) > Date.parse(view.now);
  const a = onDial(from, 52);
  const b = onDial(to, 52);
  const large = to - from > Math.PI ? 1 : 0;
  return (
    <section aria-label="Next shift" className={`${CARD} flex flex-col items-center gap-5 p-5 @md:flex-row`}>
      <svg viewBox="0 0 128 128" className="size-32 shrink-0" role="img" aria-label={`Now ${formatTime(view.now)}; ${lead.label.toLowerCase()} ${formatTime(target)}`}>
        <circle cx="64" cy="64" r="60" className="fill-muted stroke-border" strokeWidth="2" />
        {[0, 3, 6, 9].map((hour) => {
          const p = onDial((hour / 12) * 2 * Math.PI, 44);
          return (
            <text key={hour} x={p.x} y={p.y + 4} textAnchor="middle" className="fill-muted-foreground text-[11px] font-bold">
              {hour === 0 ? 12 : hour}
            </text>
          );
        })}
        {spansLess && <path d={`M${a.x} ${a.y} A52 52 0 ${large} 1 ${b.x} ${b.y}`} fill="none" strokeWidth="8" strokeLinecap="round" className={view.urgency === "late" ? "stroke-destructive" : "stroke-primary"} />}
        <circle cx={a.x} cy={a.y} r="5" className="fill-background stroke-foreground" strokeWidth="2" />
        {spansLess && <circle cx={b.x} cy={b.y} r="6" className="fill-primary" />}
        <text x="64" y="70" textAnchor="middle" className="fill-foreground text-[15px] font-extrabold">
          {lead.until.replace(/^in /, "")}
        </text>
      </svg>
      <div className="flex w-full min-w-0 flex-col gap-1.5">
        <p className="text-sm font-semibold text-muted-foreground">{lead.label}</p>
        <p className={`text-4xl ${BIG}`}>{formatTime(target)}</p>
        <button type="button" onClick={view.open.shift} className="-my-1.5 truncate py-1.5 text-left text-sm font-semibold text-muted-foreground">
          {view.job} {span(view)}
          {weatherBit(view)}
        </button>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <PrimaryButton view={view} surface="card" />
          <MissedLink view={view} className="text-muted-foreground" />
        </div>
      </div>
    </section>
  );
}

/** 22 · Half gauge: the needle side fills as the leave time comes. */
export function HalfGauge({ view }: CardProps) {
  const lead = headline(view);
  const progress = view.phase === "before" ? view.leaveProgress : view.shiftProgress;
  const length = Math.PI * 70;
  return (
    <section aria-label="Next shift" className={`${ACCENT} flex flex-col items-center gap-3 p-5`}>
      <div className="relative h-25 w-45">
        <svg viewBox="0 0 180 100" className="h-25 w-45" role="img" aria-label={`${lead.until.replace(/^in /, "")} to go`}>
          <path d="M20 90 A70 70 0 0 1 160 90" fill="none" strokeWidth="12" strokeLinecap="round" className="stroke-primary-foreground/25" />
          <path d="M20 90 A70 70 0 0 1 160 90" fill="none" strokeWidth="12" strokeLinecap="round" className="stroke-primary-foreground" strokeDasharray={`${progress * length} ${length}`} />
        </svg>
        <span className={`absolute inset-x-0 bottom-0 text-center text-3xl ${BIG}`}>{formatTime(lead.time)}</span>
      </div>
      <span className="-mt-1 text-xs font-bold">
        {lead.label} · {lead.until}
      </span>
      <button type="button" onClick={view.open.shift} className="text-sm font-bold">
        {view.job} · {span(view)}
        {weatherBit(view)}
      </button>
      <div className="flex w-full gap-2.5">
        <PrimaryButton view={view} surface="accent" className="flex-[1.5]" />
        <MissedButton view={view} surface="accent" className="flex-1" />
      </div>
    </section>
  );
}

/** 23 · Chat bubble: the card says it like a message, with quick replies as the actions. */
export function ChatBubble({ view }: CardProps) {
  const lead = headline(view);
  const action = primaryAction(view);
  const hour = new Date(view.now).getHours();
  const hello = hour < 12 ? "Morning!" : hour < 17 ? "Hi!" : "Evening!";
  const message =
    view.phase !== "before"
      ? `${view.job} is on until ${formatTime(view.end)}, ${view.untilEnd} to go.`
      : view.trip
        ? `${view.job} is at ${formatTime(view.start)}${view.day === "Today" ? "" : ` ${view.day.toLowerCase() === "tomorrow" ? "tomorrow" : `on ${view.day}`}`}. ${view.trip.verb === "Leave" ? `Leave ${view.trip.place} by` : view.trip.verb} `
        : `${view.job} starts ${view.day === "Today" ? "" : `${view.day.toLowerCase() === "tomorrow" ? "tomorrow" : `on ${view.day}`} `}at ${formatTime(view.start)}, ${lead.until}.`;
  return (
    <section aria-label="Next shift" className={`${CARD} flex flex-col gap-3 p-4`}>
      <div className="flex items-end gap-2.5">
        <span aria-hidden className="flex size-8.5 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
          S
        </span>
        <p className="rounded-[1.125rem] rounded-bl-[0.25rem] bg-muted px-3.5 py-3 text-[0.9375rem] leading-relaxed font-medium text-pretty">
          {hello} {message}
          {view.phase === "before" && view.trip && (
            <>
              <strong className="font-bold text-primary">{formatTime(view.trip.at)}</strong>, that’s {lead.until}. {view.trip.summary.replace(" · ", ", ")}
              {view.weather ? `, ${view.weather.degrees} out` : ""}.
            </>
          )}
        </p>
      </div>
      <div className="flex flex-wrap gap-2 pl-11">
        {action && (
          <button type="button" onClick={action.run} className="h-11 rounded-full bg-primary px-4.5 text-sm font-bold text-primary-foreground transition-[scale] duration-150 ease-out active:scale-[0.97]">
            {action.label}
          </button>
        )}
        {missedLabel(view) && (
          <button type="button" onClick={view.open.missed} className="h-11 rounded-full px-4.5 text-sm font-semibold text-primary ring-2 ring-primary ring-inset">
            {missedLabel(view)?.replace("?", "")}
          </button>
        )}
        <button type="button" onClick={view.open.shift} className="h-11 rounded-full px-4.5 text-sm font-semibold ring-2 ring-border ring-inset">
          See shift
        </button>
      </div>
    </section>
  );
}

/** 24 · Swipe pages: leave, the shift, the weather — one page each, scroll-snapped, with dots. */
export function SwipePages({ view }: CardProps) {
  const lead = headline(view);
  const [page, setPage] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const pages = [
    { key: "leave", title: lead.label, big: formatTime(lead.time), line: `${lead.until} · ${view.job} ${span(view)}` },
    { key: "shift", title: view.role ?? "The shift", big: view.job, line: `${view.day} · ${times(view)} · ${view.hours}` },
    ...(view.weather ? [{ key: "weather", title: view.weather.label, big: view.weather.degrees, line: view.weather.advice ? view.weather.advice.detail : "At the start of the shift" }] : []),
  ];
  const go = (index: number) => track.current?.scrollTo({ left: index * track.current.clientWidth, behavior: "smooth" });
  return (
    <section aria-label="Next shift" aria-roledescription="carousel" className={`${ACCENT} relative overflow-hidden pb-7`}>
      <div
        ref={track}
        onScroll={(event) => setPage(Math.round(event.currentTarget.scrollLeft / event.currentTarget.clientWidth))}
        className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none]"
      >
        {pages.map((item, index) => (
          <div key={item.key} role="group" aria-roledescription="page" aria-label={`${index + 1} of ${pages.length}`} className="flex w-full shrink-0 snap-start flex-col gap-2.5 p-5">
            <span className="text-xs font-bold">
              {index + 1} of {pages.length} · {item.title}
            </span>
            <span className={`truncate text-5xl ${BIG}`}>{item.big}</span>
            <span className="text-sm font-semibold">{item.line}</span>
            <PrimaryButton view={view} surface="accent" className="mt-2 w-full" />
          </div>
        ))}
      </div>
      <div className="absolute inset-x-0 bottom-0 flex justify-center">
        {pages.map((item, index) => (
          <button
            key={item.key}
            type="button"
            aria-label={`Page ${index + 1}`}
            aria-current={page === index || undefined}
            onClick={() => go(index)}
            // A thumb-sized target (24px) around the small dot it shows
            className="flex h-6 min-w-6 items-center justify-center px-0.75"
          >
            <span aria-hidden className={`h-1.5 rounded-full bg-primary-foreground transition-[width,opacity] duration-200 ease-out ${page === index ? "w-4.5" : "w-1.5 opacity-40"}`} />
          </button>
        ))}
      </div>
    </section>
  );
}

/**
 * 25 · Docked bottom bar: pinned above the tab bar (phone) or the bottom edge while Home
 * scrolls — in the thumb's reach. In the Settings preview it's drawn in place.
 */
export function DockedBar({ view, preview }: CardProps) {
  const lead = headline(view);
  const bar = (
    <div className={`${ACCENT} @container flex items-center gap-3 rounded-[1.25rem] px-4 py-3.5 ${preview ? "" : "shadow-[0_-4px_24px_-8px_rgb(0_0_0/0.35),inset_0_1px_0_rgb(255_255_255/0.16)]"}`}>
      <button type="button" onClick={view.open.shift} className="min-w-0 flex-1 text-left">
        <span className="block truncate text-xs font-bold">
          {lead.label} · {view.job} {span(view)}
        </span>
        <span className={`block text-2xl ${BIG}`}>{formatTime(lead.time)}</span>
        <span className="block text-xs font-bold">{lead.until}</span>
      </button>
      <PrimaryButton view={view} surface="accent" short />
    </div>
  );
  if (preview) return <section aria-label="Next shift">{bar}</section>;
  return (
    <section aria-label="Next shift" className="fixed right-[4.75rem] bottom-[calc(76px+env(safe-area-inset-bottom))] left-3 z-30 mx-auto max-w-xl md:inset-x-3 md:bottom-5">
      {bar}
    </section>
  );
}

/** 26 · Poster numbers: one huge number, readable at arm's length at 6 AM. */
export function Poster({ view }: CardProps) {
  const lead = headline(view);
  return (
    <section aria-label="Next shift" className={`${ACCENT} flex flex-col gap-1.5 p-5`}>
      <div className="flex justify-between gap-3 text-sm font-bold">
        <span className="shrink-0">{lead.label}</span>
        <span className="truncate">
          {view.day} · {view.job} {noMeridiem(view.start)}–{noMeridiem(view.end)}
        </span>
      </div>
      <button type="button" onClick={view.open.shift} className="flex items-end gap-2 text-left">
        <span className="text-[6.5rem] leading-[0.9] font-bold tracking-[-0.06em] tabular-nums @md:text-[7rem]">{noMeridiem(lead.time)}</span>
        <span className="pb-1.5 text-2xl font-bold">{meridiem(lead.time)}</span>
      </button>
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm font-bold">
          {lead.until}
          {weatherBit(view)}
        </span>
        <PrimaryButton view={view} surface="accent" />
      </div>
      <MissedLink view={view} className="self-start" />
    </section>
  );
}

/** 27 · Stepper: now, leave, start, end as four dots; the glowing one moves right as the day goes. */
export function Stepper({ view }: CardProps) {
  const lead = headline(view);
  const steps = [
    ...(view.trip && view.phase === "before" ? [{ key: "leave", label: "Leave", time: view.trip.at }] : []),
    { key: "start", label: "Start", time: view.start },
    { key: "end", label: "End", time: view.end },
  ];
  const nowIndex = steps.filter((step) => Date.parse(step.time) <= Date.parse(view.now)).length;
  const dots = [...steps.slice(0, nowIndex), { key: "now", label: "Now", time: view.now }, ...steps.slice(nowIndex)];
  return (
    <section aria-label="Next shift" className={`${CARD} flex flex-col gap-4 p-5`}>
      <ol className="relative flex">
        <span aria-hidden className="absolute top-[7px] right-[12%] left-[12%] h-0.5 bg-border" />
        {dots.map((dot) => {
          const isNow = dot.key === "now";
          const past = Date.parse(dot.time) < Date.parse(view.now) && !isNow;
          return (
            <li key={dot.key} className="relative flex flex-1 flex-col items-center text-center">
              <span aria-hidden className={`size-3.5 rounded-full ${isNow ? "bg-primary ring-4 ring-primary/25" : dot.key === "leave" ? "border-2 border-primary bg-card" : past ? "bg-primary/50" : "bg-muted-foreground/40"}`} />
              <span className={`mt-2 text-xs font-bold ${isNow ? "text-primary" : ""}`}>{dot.label}</span>
              <span className="text-xs font-medium text-muted-foreground tabular-nums">{noMeridiem(dot.time)}</span>
            </li>
          );
        })}
      </ol>
      <p className="text-[0.9375rem] font-semibold">
        {view.phase !== "before" ? (
          <>
            On shift at {view.job}, <span className="text-primary">{view.untilEnd} left</span>
          </>
        ) : view.trip ? (
          <>
            Next: {view.trip.verb.toLowerCase()} {view.trip.place} <span className="text-primary">{lead.until}</span> · {view.trip.summary}
          </>
        ) : (
          <>
            Next: {view.job} starts <span className="text-primary">{lead.until}</span>
          </>
        )}
      </p>
      <div className="flex gap-2.5">
        <PrimaryButton view={view} surface="card" className="flex-[1.5]" />
        <MissedButton view={view} surface="card" className="flex-1" />
      </div>
    </section>
  );
}

/** 28 · Fact chips: the answer in the theme colour, the extras in grey — easy to add more later. */
export function FactChips({ view }: CardProps) {
  const lead = headline(view);
  const extras = [lead.until, times(view), ...(view.trip && view.phase === "before" ? [`${view.trip.minutes} min`] : []), ...(view.weather ? [view.weather.degrees] : [])];
  return (
    <section aria-label="Next shift" className={`${CARD} flex flex-col gap-4 p-5`}>
      <button type="button" onClick={view.open.shift} className="-my-1.5 py-1.5 text-left text-[0.9375rem] font-semibold text-muted-foreground">
        {view.job} · {view.day}
      </button>
      <div className="flex flex-wrap gap-2">
        <span className="rounded-full bg-primary px-3.5 py-2 text-xl font-bold text-primary-foreground tabular-nums">
          {lead.label.startsWith("Leave") ? "Leave" : lead.label} {noMeridiem(lead.time)}
        </span>
        {extras.map((fact) => (
          <span key={fact} className="rounded-full bg-muted px-3.5 py-2 text-[0.9375rem] font-semibold tabular-nums">
            {fact}
          </span>
        ))}
      </div>
      <PrimaryButton view={view} surface="card" className="h-12 w-full text-base" />
      <MissedLink view={view} className="-mt-1 self-center text-muted-foreground" />
    </section>
  );
}

/** 29 · Calendar block: a date tile like a calendar event — works for tomorrow or later in the week too. */
export function CalendarBlock({ view }: CardProps) {
  const lead = headline(view);
  return (
    <section aria-label="Next shift" className={`${CARD} flex gap-3.5 p-3.5`}>
      <span className="flex w-19 shrink-0 flex-col items-center justify-center gap-0.5 rounded-[0.875rem] bg-primary py-2.5 text-primary-foreground">
        <span className="text-xs font-bold">{view.date.weekday}</span>
        <span className="text-4xl leading-none font-bold tabular-nums">{view.date.day}</span>
        <span className="text-xs font-bold">{view.date.month}</span>
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 py-1">
        <button type="button" onClick={view.open.shift} className="text-left">
          <span className="block truncate text-lg font-bold">{view.job}</span>
          <span className="block truncate text-sm font-medium text-muted-foreground">
            {times(view)}
            {view.role ? ` · ${view.role}` : ""}
            {weatherBit(view)}
          </span>
        </button>
        <span className="mt-1 text-sm font-semibold text-primary">{lead.label}</span>
        <span className={`text-3xl ${BIG}`}>{formatTime(lead.time)}</span>
        <div className="mt-2 flex gap-2">
          <PrimaryButton view={view} surface="card" short className="flex-[1.3]" />
          <MissedButton view={view} surface="card" className="flex-1" />
        </div>
      </div>
    </section>
  );
}

/** 30 · Two shifts in a day: this one in full, and a strip for what comes after. */
export function TwoShifts({ view }: CardProps) {
  const lead = headline(view);
  return (
    <section aria-label="Next shift" className={`${ACCENT} overflow-hidden`}>
      <div className="flex flex-col gap-2.5 p-5">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-sm font-bold">{lead.label}</span>
          <span className="text-sm font-bold tabular-nums">{lead.until}</span>
        </div>
        <span className={`text-5xl ${BIG}`}>{formatTime(lead.time)}</span>
        <button type="button" onClick={view.open.shift} className="text-left text-sm font-bold">
          {view.job} · {span(view)}
          {weatherBit(view)}
        </button>
        <div className="mt-1 flex gap-2.5">
          <PrimaryButton view={view} surface="accent" className="flex-[1.5]" />
          <MissedButton view={view} surface="accent" className="flex-1" />
        </div>
      </div>
      <p className="flex justify-between gap-3 bg-primary-well px-5 py-3 text-sm font-semibold">
        {view.then ? (
          <span className="truncate">
            Then: {view.then.job} · {view.then.span}
          </span>
        ) : (
          <span>Nothing else on {view.day === "Today" ? "today" : view.day}</span>
        )}
      </p>
    </section>
  );
}
