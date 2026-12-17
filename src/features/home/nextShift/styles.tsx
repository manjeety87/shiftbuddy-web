"use client";

import type { ComponentType } from "react";
import { formatTime } from "@/lib/dateUtils";
import { headline, missedLabel, type NextShiftView } from "./model";
import { MissedButton, MissedLink, PrimaryButton, SlideButton, span, times, WeatherPill } from "./parts";
import { CalendarBlock, ChatBubble, ClockFace, DockedBar, FactChips, HalfGauge, Poster, Stepper, SwipePages, TwoShifts, type CardProps } from "./moreStyles";

// The next-shift card, twenty-one ways (Settings › Customize). Each is only a layout of the
// same NextShiftView (model.ts): the same facts and actions, every state included. A new
// style is one component here and one line in CARD_STYLES.

type Card = ComponentType<CardProps>;

const ACCENT = "rounded-[1.25rem] bg-primary text-primary-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.16),0_1px_2px_rgb(0_0_0/0.12),0_12px_32px_-16px_rgb(0_0_0/0.35)] **:focus-visible:outline-primary-foreground";
const CARD = "surface rounded-[1.25rem]";
const BIG = "font-bold leading-none tracking-tight tabular-nums whitespace-nowrap";

/** "in 1h 12m", "now", or how long is left */
const until = (view: NextShiftView) => headline(view).until;
/** A short line under the job: when it runs, or that it's on now */
const when = (view: NextShiftView) => (view.phase === "before" ? `${view.day} · ${times(view)} · ${view.hours}` : `On now · ${times(view)}`);
/** The trip as a line, or the shift's length when there's no trip to show */
const tripLine = (view: NextShiftView) => (view.trip ? (view.trip.lateMinutes > 0 ? `${view.trip.summary} · about ${view.trip.lateMinutes} min late` : view.trip.summary) : `${view.hours} shift`);

/** Route-first: the bus numbers are what a daily rider reads; the time stays big. (The default.) */
const RouteFirst: Card = ({ view }) => {
  const lead = headline(view);
  return (
    // A wide card (a desktop Home): what you need to know on the left, what you can do on the right,
    // instead of one column stretched across the page with the countdown a screen away from the time
    <section aria-label="Next shift" className={`${CARD} flex flex-col gap-4 p-5 @2xl:grid @2xl:grid-cols-[minmax(0,1fr)_minmax(14rem,auto)] @2xl:items-center @2xl:gap-x-8 @2xl:p-6`}>
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex items-start justify-between gap-3 @2xl:justify-start @2xl:gap-10">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-muted-foreground">{lead.label}</p>
            <p className={`text-4xl ${BIG}`}>{formatTime(lead.time)}</p>
          </div>
          <div className="flex flex-col items-end gap-1.5 @2xl:items-start">
            <span className="text-sm font-bold text-primary tabular-nums">{lead.until}</span>
            <WeatherPill view={view} className="bg-muted" />
          </div>
        </div>
        {view.trip && view.trip.lines.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5 text-sm font-bold">
            {view.trip.lines.map((line, index) => (
              <span key={`${line}-${index}`} className="flex items-center gap-1.5">
                {index > 0 && <span aria-hidden className="text-muted-foreground">›</span>}
                <span className="rounded-lg bg-primary/12 px-2.5 py-1 text-primary">{line}</span>
              </span>
            ))}
            <span className="ml-auto text-muted-foreground tabular-nums @2xl:ml-3">{view.trip.minutes} min</span>
          </div>
        ) : (
          view.trip && <p className="text-sm font-semibold text-muted-foreground">{tripLine(view)}</p>
        )}
        <button type="button" onClick={view.open.shift} className="-my-1.5 rounded-md py-1.5 text-left text-sm font-medium text-muted-foreground">
          {view.phase === "before" ? `${view.day === "Today" ? "" : `${view.day} · `}Arrive ${formatTime(view.start)} at ` : "At "}
          <span className="font-semibold text-foreground">{view.job}</span> · ends {formatTime(view.end)}
          {view.trip?.lateMinutes ? <span className="font-semibold text-destructive-ink"> · about {view.trip.lateMinutes} min late</span> : null}
        </button>
        {view.alternative && (
          <button type="button" onClick={view.alternative.choose} className="-mt-2 self-start text-xs font-semibold text-primary underline underline-offset-2">
            {view.alternative.label}
          </button>
        )}
      </div>
      {/* Shared on a phone-sized card; a mid-size one keeps their own size; a wide one stacks them in its own column */}
      <div className="flex gap-2.5 @xl:justify-start @2xl:flex-col @2xl:self-stretch @2xl:justify-center @2xl:border-l @2xl:border-border @2xl:pl-8">
        <PrimaryButton view={view} surface="card" className="flex-[1.5] @xl:flex-none" />
        <MissedButton view={view} surface="card" className="flex-1 @xl:flex-none" />
      </div>
    </section>
  );
};

/** Boarding pass: a ticket with a stub; the stub holds the countdown and the one action. */
const BoardingPass: Card = ({ view }) => {
  const lead = headline(view);
  return (
    <section aria-label="Next shift" className={`${ACCENT} flex min-h-48 overflow-hidden`}>
      <button type="button" onClick={view.open.shift} className="flex min-w-0 flex-1 flex-col justify-between gap-3 p-5 text-left">
        <span>
          <span className="block truncate text-sm font-bold">
            {view.job}
            {view.role ? ` · ${view.role}` : ""}
          </span>
          <span className="block text-sm font-medium tabular-nums">{when(view)}</span>
        </span>
        <span>
          <span className="block text-sm font-semibold">{lead.label}</span>
          <span className={`block text-4xl @md:text-5xl ${BIG}`}>{formatTime(lead.time)}</span>
        </span>
        <span className="block truncate text-sm font-semibold">{tripLine(view)}</span>
      </button>
      <span aria-hidden className="my-4 border-l-[3px] border-dotted border-primary-foreground/45" />
      <div className="flex w-28 shrink-0 flex-col items-center justify-between gap-3 bg-primary-well px-2.5 py-5 text-center">
        <WeatherPill view={view} className="h-7 px-2" />
        <span>
          <span className="block text-xs font-bold">{view.phase === "before" ? (view.trip ? "Leave in" : "Starts in") : "Ends in"}</span>
          <span className="block text-2xl leading-tight font-bold tabular-nums">{view.phase === "before" ? (view.trip ? (view.untilLeave ?? "now") : view.untilStart) : view.untilEnd}</span>
        </span>
        <PrimaryButton view={view} surface="accent" short bare className="w-full px-2" />
      </div>
    </section>
  );
};

/** Countdown ring: fills as the leave time comes (or through the shift once it's on). */
const Ring: Card = ({ view }) => {
  const lead = headline(view);
  const progress = view.phase === "before" ? view.leaveProgress : view.shiftProgress;
  const radius = 54;
  const length = 2 * Math.PI * radius;
  const center = view.phase === "before" ? (view.trip ? (view.untilLeave ?? "Now") : view.untilStart) : view.untilEnd;
  const caption = view.phase === "before" ? (view.trip ? "to leave" : "to start") : "left";
  return (
    <section aria-label="Next shift" className={`${CARD} flex flex-col items-center gap-5 p-5 @md:flex-row`}>
      <div className="relative size-32 shrink-0">
        <svg viewBox="0 0 128 128" className="size-32 -rotate-90" role="img" aria-label={`${center} ${caption}`}>
          <circle cx="64" cy="64" r={radius} fill="none" strokeWidth="10" className="stroke-muted" />
          <circle cx="64" cy="64" r={radius} fill="none" strokeWidth="10" strokeLinecap="round" className={view.urgency === "late" ? "stroke-destructive" : "stroke-primary"} strokeDasharray={`${progress * length} ${length}`} />
        </svg>
        <span className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold tabular-nums">{center}</span>
          <span className="text-xs font-semibold text-muted-foreground">{caption}</span>
        </span>
      </div>
      <div className="flex w-full min-w-0 flex-col gap-1.5">
        <p className="text-sm font-semibold text-muted-foreground">{lead.label}</p>
        <p className={`text-4xl ${BIG}`}>{formatTime(lead.time)}</p>
        <button type="button" onClick={view.open.shift} className="-my-1.5 truncate py-1.5 text-left text-sm font-semibold text-muted-foreground">
          {view.job} · {span(view)}
        </button>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <PrimaryButton view={view} surface="card" />
          <MissedLink view={view} className="text-muted-foreground" />
        </div>
      </div>
    </section>
  );
};

/** Leave → start: two equal numbers, the whole question of "am I on time?". */
const LeaveStart: Card = ({ view }) => {
  const first = view.phase === "before" ? (view.trip ? { label: view.trip.verb === "Leave" ? "Leave" : view.trip.verb, time: view.trip.at } : { label: "Now", time: null }) : { label: "Started", time: view.start };
  const second = view.phase === "before" ? { label: "Start", time: view.start } : { label: "Ends", time: view.end };
  return (
    <section aria-label="Next shift" className={`${ACCENT} flex flex-col gap-4 p-5`}>
      <div className="flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold">{first.label}</p>
          <p className={`text-4xl ${BIG}`}>{first.time ? formatTime(first.time).replace(/ (AM|PM)$/, "") : "—"}</p>
        </div>
        <p className="pb-1 text-center text-sm leading-tight font-semibold">
          {view.phase === "before" ? (view.trip ? `${view.trip.minutes} min` : `in ${view.untilStart}`) : view.hours}
          <span aria-hidden className="block text-xl">→</span>
        </p>
        <div className="min-w-0 flex-1 text-right">
          <p className="text-xs font-bold">{second.label}</p>
          <p className={`text-4xl ${BIG}`}>{formatTime(second.time).replace(/ (AM|PM)$/, "")}</p>
        </div>
      </div>
      <button type="button" onClick={view.open.shift} className="text-left text-sm font-semibold">
        {view.job} · ends {formatTime(view.end)} · {until(view)}
      </button>
      <PrimaryButton view={view} surface="accent" className="w-full" />
      {missedLabel(view) && <MissedLink view={view} className="-mt-1 self-center" />}
    </section>
  );
};

/** Slide to start: a deliberate gesture that reads as "I'm going now". */
const Slide: Card = ({ view }) => {
  const lead = headline(view);
  return (
    <section aria-label="Next shift" className={`${CARD} flex flex-col gap-4 p-5`}>
      <button type="button" onClick={view.open.shift} className="-my-1 flex items-baseline justify-between gap-3 py-1 text-left">
        <span className="truncate text-lg font-bold">{view.job}</span>
        <span className="shrink-0 text-sm font-semibold text-muted-foreground tabular-nums">
          {view.day} · {times(view)}
        </span>
      </button>
      <p>
        <span className="text-sm font-semibold text-muted-foreground">{lead.label} </span>
        <span className={`text-4xl text-primary ${BIG}`}>{formatTime(lead.time)}</span>
        <span className="ml-2 text-sm font-semibold text-muted-foreground">{lead.until}</span>
      </p>
      <SlideButton view={view} />
      <MissedLink view={view} className="self-start text-muted-foreground" />
    </section>
  );
};

const MOOD = {
  onTrack: { text: "On track", className: "bg-primary text-primary-foreground" },
  leaveSoon: { text: "Leave soon", className: "bg-warning/25 text-warning-ink" },
  late: { text: "Running late", className: "bg-destructive/15 text-destructive-ink" },
};

/** Status banner: the strip says the mood — on track, leave soon, running late — in colour, not small print. */
const StatusBanner: Card = ({ view }) => {
  const lead = headline(view);
  const mood = view.phase !== "before" ? { text: view.phase === "clockedIn" ? "Clocked in" : "On now", className: MOOD.onTrack.className } : MOOD[view.urgency];
  return (
    <section aria-label="Next shift" className={`${CARD} overflow-hidden`}>
      <p className={`flex justify-between gap-3 px-5 py-3 text-sm font-bold ${mood.className}`}>
        <span>{mood.text}</span>
        <span className="tabular-nums">
          {lead.label.startsWith("Leave") ? "Leave " : lead.label === "Ends" ? "Ends " : "Starts "}
          {lead.until}
        </span>
      </p>
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-muted-foreground">{lead.label}</p>
            <p className={`text-4xl ${BIG}`}>{formatTime(lead.time)}</p>
          </div>
          <button type="button" onClick={view.open.shift} className="text-right text-sm leading-snug font-semibold text-muted-foreground">
            {view.job}
            <br />
            {span(view)}
            {view.weather ? ` · ${view.weather.degrees}` : ""}
          </button>
        </div>
        <div className="flex gap-2.5">
          <PrimaryButton view={view} surface="card" className="flex-[1.5]" />
          <MissedButton view={view} surface="card" className="flex-1" />
        </div>
      </div>
    </section>
  );
};

/** Compact row: the smallest card, one line, so Home shows more below it. */
const Compact: Card = ({ view }) => {
  const lead = headline(view);
  return (
    <section aria-label="Next shift" className={`${ACCENT} flex items-center gap-3 py-3.5 pr-3.5 pl-5`}>
      <button type="button" onClick={view.open.shift} className="min-w-0 flex-1 text-left">
        <span className="block truncate text-sm font-semibold">
          {lead.label} · {view.job} {span(view)}
        </span>
        <span className={`block text-3xl ${BIG}`}>{formatTime(lead.time)}</span>
        <span className="block truncate text-sm font-semibold">
          {lead.until}
          {view.weather ? ` · ${view.weather.degrees}` : ""}
        </span>
      </button>
      <PrimaryButton view={view} surface="accent" short />
    </section>
  );
};

/** Day steps with now: a plain list; the "now" row moves down as the day goes. */
const DaySteps: Card = ({ view }) => {
  const steps = [
    ...(view.trip && view.phase === "before" ? [{ key: "leave", time: view.trip.at, text: `${view.trip.verb} ${view.trip.place} · ${view.trip.summary}` }] : []),
    { key: "start", time: view.start, text: `${view.job} starts` },
    { key: "end", time: view.end, text: `Shift ends · ${view.hours}` },
  ];
  const nowText = view.phase !== "before" ? `${view.untilEnd} left` : view.untilLeave ? `${view.untilLeave} until you leave` : `On your way · starts in ${view.untilStart}`;
  // Where "now" goes: before leaving, first; on the way, after leaving; during the shift, after it started
  const nowAfter = view.phase !== "before" ? "start" : view.untilLeave ? null : "leave";
  const rows = nowAfter === null ? ["now", ...steps.map((step) => step.key)] : steps.flatMap((step) => (step.key === nowAfter ? [step.key, "now"] : [step.key]));
  return (
    <section aria-label="Next shift" className={`${CARD} flex flex-col gap-4 p-5`}>
      <ol className="flex flex-col gap-3.5">
        {rows.map((key) => {
          if (key === "now")
            return (
              <li key="now" className="flex items-center gap-3">
                <span aria-hidden className="size-3 shrink-0 rounded-full bg-primary ring-4 ring-primary/25" />
                <span className="w-16 shrink-0 text-xs font-bold text-primary">Now</span>
                <span className="text-sm font-semibold">{nowText}</span>
              </li>
            );
          const step = steps.find((item) => item.key === key)!;
          const past = rows.indexOf(key) < rows.indexOf("now");
          return (
            <li key={key} className={`flex items-center gap-3 ${past ? "text-muted-foreground" : ""}`}>
              <span aria-hidden className={`size-3 shrink-0 rounded-full ${key === "leave" ? "border-2 border-primary" : past ? "bg-muted-foreground/50" : "bg-foreground/60"}`} />
              <span className="w-16 shrink-0 text-base font-bold tabular-nums">{formatTime(step.time).replace(/ (AM|PM)$/, "")}</span>
              <span className="min-w-0 text-sm font-semibold">{step.text}</span>
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap items-center gap-3">
        <PrimaryButton view={view} surface="card" className="flex-1" />
        <MissedLink view={view} className="text-muted-foreground" />
      </div>
    </section>
  );
};

/** High contrast: the brightest (or darkest) thing on Home, inverted from the page, so it's found first. */
const Contrast: Card = ({ view }) => {
  const lead = headline(view);
  return (
    <section aria-label="Next shift" className="flex flex-col gap-3 rounded-[1.25rem] bg-foreground p-5 text-background">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-bold">Next · {view.day}</span>
        <WeatherPill view={view} className="bg-background text-foreground" />
      </div>
      <p className={`text-5xl ${BIG}`}>
        {lead.label.startsWith("Leave") ? "Leave" : lead.label} {formatTime(lead.time).replace(/ (AM|PM)$/, "")}
      </p>
      <p className="text-base font-bold">{lead.until}</p>
      <button type="button" onClick={view.open.shift} className="-my-1.5 truncate py-1.5 text-left text-sm font-semibold opacity-85">
        {view.job}
        {view.role ? ` · ${view.role}` : ""} · {times(view)}
      </button>
      <div className="flex gap-2.5">
        <PrimaryButton view={view} surface="inverse" className="flex-[1.5]" />
        <MissedButton view={view} surface="inverse" className="flex-1" />
      </div>
    </section>
  );
};

/** Weather-aware: the weather matters for the trip, so it gets a real sentence (from the forecast's advice). */
const WeatherAware: Card = ({ view }) => {
  const lead = headline(view);
  return (
    <section aria-label="Next shift" className={`${ACCENT} flex flex-col gap-4 p-5`}>
      {view.weather && (
        <button type="button" onClick={view.open.weather} className="flex items-center gap-3 rounded-xl bg-primary-well px-3.5 py-2.5 text-left">
          <span className="text-2xl font-bold tabular-nums">{view.weather.degrees}</span>
          <span className="text-sm leading-snug font-semibold">{view.weather.advice ? `${view.weather.advice.title}. ${view.weather.advice.detail}` : view.weather.label}</span>
        </button>
      )}
      <button type="button" onClick={view.open.shift} className="text-left">
        <span className="block text-sm font-semibold">{lead.label}</span>
        <span className={`block text-5xl ${BIG}`}>{formatTime(lead.time)}</span>
        <span className="mt-1 block text-sm font-semibold">
          {view.job} {span(view)} · {view.trip ? view.trip.summary : lead.until}
        </span>
      </button>
      <PrimaryButton view={view} surface="accent" className="w-full" />
      {missedLabel(view) && <MissedLink view={view} className="-mt-1 self-center" />}
    </section>
  );
};

/**
 * Day line: leave → the trip (dashed) → the shift (solid), with a dot for now. The trip gets
 * a fixed 30% of the line: to scale, an hour's ride beside 8 hours is a sliver.
 */
const DayLine: Card = ({ view }) => {
  const TRIP = 30;
  const trip = view.phase === "before" ? view.trip : null;
  const nowAt = view.phase !== "before" ? (trip ? TRIP : 0) + view.shiftProgress * (trip ? 100 - TRIP : 100) : null;
  return (
    <section aria-label="Next shift" className={`${ACCENT} flex flex-col gap-6 p-5 sm:p-6`}>
      <div className="flex items-start gap-3">
        <button type="button" onClick={view.open.shift} className="min-w-0 flex-1 text-left">
          <span className="block text-sm font-semibold tabular-nums">{view.phase === "before" ? `${view.day}, starts in ${view.untilStart}` : `On now, ends in ${view.untilEnd}`}</span>
          <span className="mt-1 line-clamp-2 text-3xl font-bold tracking-tight @3xl:text-4xl">{view.job}</span>
          {view.role && <span className="block truncate text-base">{view.role}</span>}
        </button>
        <WeatherPill view={view} className="h-11 bg-primary-well px-3.5" />
      </div>
      <div aria-hidden className="relative mt-4 hidden h-3 @2xl:block">
        <span className="absolute bottom-full mb-1.5 -translate-x-1/2 text-xs font-semibold" style={{ left: `${trip ? (TRIP + 100) / 2 : 50}%` }}>
          {view.hours} shift
        </span>
        {trip && <span className="absolute top-1/2 left-0 border-t-2 border-dashed border-primary-foreground/55" style={{ width: `${TRIP}%` }} />}
        <span className="absolute top-1/2 right-0 h-1.5 -translate-y-1/2 rounded-full bg-primary-foreground/25" style={{ left: trip ? `${TRIP}%` : 0 }} />
        {nowAt != null && <span className="absolute top-1/2 left-0 h-1.5 -translate-y-1/2 rounded-full bg-primary-foreground" style={{ width: `${nowAt}%` }} />}
        {trip && <span className="absolute top-1/2 left-0 size-3 -translate-y-1/2 rounded-full border-2 border-primary-foreground bg-primary" />}
        <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary-foreground" style={{ left: trip ? `${TRIP}%` : "6px" }} />
        <span className="absolute top-1/2 right-0 size-3 -translate-y-1/2 rounded-full bg-primary-foreground" />
        {nowAt != null && <span className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary-foreground ring-4 ring-primary-foreground/30" style={{ left: `${nowAt}%` }} />}
      </div>
      <div className="-mt-3 hidden text-sm @2xl:flex">
        {trip && (
          <div className="min-w-0 pr-4" style={{ width: `${TRIP}%` }}>
            <p className="text-xl leading-tight font-bold tabular-nums">{formatTime(trip.at)}</p>
            <p className="font-medium">
              {trip.verb} {trip.place}
            </p>
            <p className="truncate text-xs">{tripLine(view)}</p>
          </div>
        )}
        <div className="flex min-w-0 flex-1 justify-between gap-4">
          <div>
            <p className="text-xl leading-tight font-bold tabular-nums">{formatTime(view.start)}</p>
            <p className="font-medium">Shift starts</p>
          </div>
          <div className="text-right">
            <p className="text-xl leading-tight font-bold tabular-nums">{formatTime(view.end)}</p>
            <p className="font-medium">Ends</p>
          </div>
        </div>
      </div>
      <ol className="flex flex-col gap-3 @2xl:hidden">
        {trip && (
          <li className="flex gap-3">
            <span aria-hidden className="mt-1.5 size-3 shrink-0 rounded-full border-2 border-primary-foreground" />
            <span>
              <span className="block text-lg leading-tight font-bold tabular-nums">
                {formatTime(trip.at)} · {trip.verb} {trip.place}
              </span>
              <span className="block text-xs">{tripLine(view)}</span>
            </span>
          </li>
        )}
        <li className="flex gap-3">
          <span aria-hidden className="mt-1.5 size-3 shrink-0 rounded-full bg-primary-foreground" />
          <span>
            <span className="block text-lg leading-tight font-bold tabular-nums">{times(view)}</span>
            <span className="block text-xs">{view.phase === "before" ? `${view.hours} shift` : `${view.untilEnd} left`}</span>
          </span>
        </li>
      </ol>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MissedLink view={view} />
        <div className="flex items-center gap-3">
          {view.clockInOpensAt && <span className="text-xs font-medium tabular-nums">Clock in opens {view.clockInOpensAt}</span>}
          <PrimaryButton view={view} surface="accent" />
        </div>
      </div>
    </section>
  );
};

export const CARD_STYLES = [
  { id: "routeFirst", name: "Route first", description: "The bus numbers and the leave time, big. For daily riders.", Card: RouteFirst },
  { id: "boardingPass", name: "Boarding pass", description: "A ticket with a stub for the countdown and the action.", Card: BoardingPass },
  { id: "ring", name: "Countdown ring", description: "A ring that fills as it gets close to leaving.", Card: Ring },
  { id: "leaveStart", name: "Leave → start", description: "Two numbers: when to go, when it starts.", Card: LeaveStart },
  { id: "slide", name: "Slide to start", description: "Slide when you head out — no accidental taps.", Card: Slide },
  { id: "statusBanner", name: "Status banner", description: "On track, leave soon or running late, in colour.", Card: StatusBanner },
  { id: "compact", name: "Compact", description: "One small row, so Home shows more below.", Card: Compact },
  { id: "daySteps", name: "Day steps", description: "The day as a list, with “now” moving down it.", Card: DaySteps },
  { id: "contrast", name: "High contrast", description: "Inverted from the page, so it’s found first.", Card: Contrast },
  { id: "weatherAware", name: "Weather first", description: "What the weather means for the trip, in a sentence.", Card: WeatherAware },
  { id: "dayLine", name: "Day line", description: "Leave, the trip and the shift drawn as one line.", Card: DayLine },
  { id: "clockFace", name: "Clock face", description: "The time until you leave, as an arc on a real clock.", Card: ClockFace },
  { id: "halfGauge", name: "Half gauge", description: "A gauge that fills as leaving time comes.", Card: HalfGauge },
  { id: "chat", name: "Chat bubble", description: "Said like a message, with quick replies.", Card: ChatBubble },
  { id: "swipePages", name: "Swipe pages", description: "Leave, the shift and the weather, one page each.", Card: SwipePages },
  { id: "docked", name: "Docked bar", description: "Pinned to the bottom while Home scrolls, in thumb’s reach.", Card: DockedBar },
  { id: "poster", name: "Poster number", description: "One huge time, readable from across the room.", Card: Poster },
  { id: "stepper", name: "Stepper", description: "Now, leave, start, end — the glowing dot moves on.", Card: Stepper },
  { id: "factChips", name: "Fact chips", description: "The answer in colour, the extras as chips.", Card: FactChips },
  { id: "calendarBlock", name: "Calendar block", description: "A date tile, like an event in your calendar.", Card: CalendarBlock },
  { id: "twoShifts", name: "Two shifts", description: "This shift in full, and what comes after it.", Card: TwoShifts },
] as const;

export type CardStyleId = (typeof CARD_STYLES)[number]["id"];
export const DEFAULT_CARD_STYLE: CardStyleId = "routeFirst";
export const isCardStyle = (value: unknown): value is CardStyleId => CARD_STYLES.some((style) => style.id === value);
