"use client";

import { CalendarPlus, ChevronRight, Navigation, Plus, Repeat, Route, ScanLine, Timer, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { PeriodNav } from "@/components/PeriodNav";
import { PeriodSummary } from "@/components/PeriodSummary";
import { isHappeningNow, ShiftList, ShiftRow } from "@/components/ShiftRow";
import { Button, Spinner } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { LoadError, SkeletonRows } from "@/components/ui/States";
import type { Shift } from "@/interfaces/shift.d";
import { errorMessage } from "@/lib/api";
import { getLeavePlan, summarizeLeavePlan, type StartChoice, type LeavePlan } from "@/lib/commute";
import { getConflicts } from "@/lib/conflicts";
import { formatCountdown, formatTime, getWeekDays, isSameDay } from "@/lib/dateUtils";
import { addDays, formatDayLabel, startOfDay } from "@/lib/inputs";
import { jobName, jobRole } from "@/lib/jobLabels";
import { notify } from "@/lib/notify";
import { setPreference, useIsWide, usePreference } from "@/lib/preferences";
import { useUser } from "@/lib/session";
import { getIncomingShares, getSharedShifts } from "@/lib/shares";
import { useShiftsChanged } from "@/lib/shiftEvents";
import { getMyShifts } from "@/lib/shifts";
import { formatDuration } from "@/lib/shiftTime";
import { openSheet, useOpenSheets, usePickedDay } from "@/lib/sheets";
import { featuresOf } from "@/lib/features";
import { clockIn, CLOCK_IN_OPENS_MINUTES_BEFORE, clockOut, getCurrentEntry, getUnloggedShifts, useTimesheetChanged, type TimeEntry } from "@/lib/timesheet";
import { commuteLabel } from "@/lib/travelConflicts";
import { useFetch } from "@/lib/useFetch";
import { useMyJobs } from "@/lib/useMyJobs";
import { useNow } from "@/lib/useNow";
import { formatDegrees, getShiftWeather } from "@/lib/weather";
import { GettingStarted } from "./GettingStarted";
import { MonthBoard, PeopleFilter, WeekBoard, type BoardEntry, type BoardPerson } from "./ScheduleBoard";
import { ComingUpCard, TodayCard, type ComingUp, type PersonToday } from "./TodayCard";
import { UnloggedHoursCard } from "./UnloggedHoursCard";
import { WeatherGlyph } from "../weather/WeatherSheet";

const MINUTE_MS = 60000;
const DAY_MS = 24 * 60 * MINUTE_MS;

const greeting = (hour: number) => (hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening");
const VIEWS = [
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
] as const;

/** The id the people filter uses for your own shifts */
const ME = "me";
/** One colour per person who shares with you, in the order they come; yours is the theme's own */
const PERSON_COLOURS = ["#557a95", "#b0674a", "#866aa0", "#c29a45"];

/** How far ahead "next shift" looks for the people who share with you */
const LOOK_AHEAD_DAYS = 14;
const RECENT_DAYS = 28;
/** How many shifts the "Coming up" list names */
const COMING_UP = 5;

/** Every schedule shared with you, for these days. Someone's being unavailable leaves them out; it never fails the page. */
const loadSharedSchedules = async (from: Date, to: Date) => {
  const shares = await getIncomingShares().catch(() => []);
  const lists = await Promise.all(shares.map((share) => getSharedShifts(share.owner.id, from.toISOString(), to.toISOString()).catch(() => null)));
  return lists.filter((list) => list !== null);
};

/**
 * Nothing coming up, but the page isn't empty — the week below has your earlier
 * shifts, or other people's: one quiet row, not the first-run banner. The banner
 * on a page full of shifts read as "you have no shifts at all" (the user, 2026-10-17).
 */
function NoShiftsStrip({ hadShifts }: { hadShifts: boolean }) {
  return (
    <section aria-label="Your shifts" className="surface mb-7 flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3.5">
      <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-muted/60 text-primary">
        <CalendarPlus className="size-4.5" />
      </span>
      <div className="min-w-48 flex-1">
        <h2 className="text-base font-semibold">{hadShifts ? "No more shifts coming up" : "You have no shifts coming up"}</h2>
        <p className="text-sm text-pretty text-muted-foreground">{hadShifts ? "Add your next one, or scan your new schedule." : "Add one yourself, or scan a photo of your schedule."}</p>
      </div>
      <div className="flex gap-2">
        <Button icon={<Plus aria-hidden className="size-4" />} onClick={() => openSheet({ kind: "shift" })}>
          Add Shift
        </Button>
        <Button variant="secondary" icon={<ScanLine aria-hidden className="size-4" />} onClick={() => openSheet({ kind: "scan" })}>
          Scan Schedule
        </Button>
      </div>
    </section>
  );
}

const shortDate = (date: Date) => date.toLocaleDateString("en-US", { month: "short", day: "numeric" });

interface Issue {
  key: string;
  text: string;
  when: string;
  open: () => void;
}

/** While on the clock: where, since when, and the way to stop it. It arrives rather than pops — a state just changed. */
function ClockedInCard({ entry, now }: { entry: TimeEntry; now: number }) {
  const [busy, setBusy] = useState(false);
  const elapsed = Math.max(0, Math.round((now - Date.parse(entry.clockIn)) / MINUTE_MS));

  const stop = async () => {
    setBusy(true);
    try {
      const done = await clockOut();
      const paid = Math.max(0, Math.round((Date.parse(done.clockOut ?? done.clockIn) - Date.parse(done.clockIn)) / MINUTE_MS) - done.breakMinutes);
      notify.success(`Clocked out · ${formatDuration(paid)} paid`, {
        description: done.breakMinutes ? `${done.breakMinutes} min unpaid break taken off` : undefined,
        action: { label: "Edit", onPress: () => openSheet({ kind: "timeEntry", entryId: done.id }) },
      });
    } catch (failure) {
      notify.error("Couldn’t clock out", { description: errorMessage(failure) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-label="On the clock"
      className="mb-5 flex items-center gap-4 rounded-[0.875rem] bg-primary px-5 py-4 text-primary-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.2),0_1px_2px_rgb(0_0_0/0.14)] transition-[opacity,scale] duration-300 ease-out starting:scale-[0.98] starting:opacity-0"
    >
      <span aria-hidden className="relative flex size-2.5 shrink-0">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-current opacity-60 motion-reduce:hidden" />
        <span className="relative inline-flex size-2.5 rounded-full bg-current" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold opacity-85">On the clock</p>
        <p className="truncate text-xl font-semibold">{jobName(entry.job)}</p>
      </div>
      <p className="hidden text-right text-sm tabular-nums opacity-90 sm:block">
        Since {formatTime(entry.clockIn)}
        <span className="block text-lg font-semibold opacity-100">{formatDuration(elapsed)}</span>
      </p>
      <Button variant="secondary" busy={busy} onClick={stop}>
        Clock Out
      </Button>
    </section>
  );
}

/**
 * When to leave for the next shift, and from where. The backend starts from the shift
 * just before when there is one (you're already out — Boathouse, then the shop across the
 * mall), otherwise from home. "From home?" asks the what-if for this shift only.
 */
function useLeavePlan(shift: Shift, from: StartChoice, enabled: boolean) {
  const user = useUser();
  return useFetch(
    () => (enabled ? getLeavePlan(shift.id, from).catch(() => null) : Promise.resolve(null)),
    [shift.id, from, enabled, shift.startTime, user.commuteMode, user.arrivalBufferMinutes, user.homeLocation?.address],
  );
}

/** "Leave home by 7:38 AM" — or the shift before's name, or "head over" in the same building. */
const leaveWords = (plan: LeavePlan) =>
  plan.sameBuilding
    ? { verb: "Head over", place: plan.from.name, at: plan.arriveBy }
    : plan.leavesAsShiftEnds
      ? { verb: "Leave as it ends", place: plan.from.name, at: plan.leaveAt }
      : { verb: "Leave", place: plan.from.kind === "previousShift" ? plan.from.name : "home", at: plan.leaveAt };

/** Where "now" sits on the line: 0–1 within the commute part, then within the shift. Null outside the line. */
const nowOnLine = (now: number, leave: number | null, start: number, end: number) => {
  if (now >= end) return null;
  if (now >= start) return { part: "shift" as const, at: (now - start) / (end - start) };
  if (leave != null && now >= leave) return { part: "commute" as const, at: (now - leave) / (start - leave) };
  return null;
};

/**
 * The day as a line: leave → the trip (dashed) → the shift (solid), with a dot for now. Wide
 * cards draw it across; narrow ones as a boarding-pass itinerary, top to bottom. The trip
 * gets a fixed share of the line, not its share of the hours: an hour's bus ride drawn to
 * scale next to an 8-hour shift would be a sliver with its labels on top of each other.
 */
function DayLine({ shift, plan, now, alternative }: { shift: Shift; plan: LeavePlan | null; now: number; alternative: React.ReactNode }) {
  const start = Date.parse(shift.startTime);
  const end = Date.parse(shift.endTime);
  const trip = plan && !plan.sameBuilding ? plan : null;
  const words = plan ? leaveWords(plan) : null;
  const leave = trip ? Date.parse(trip.leaveAt) : null;
  const hours = formatDuration(Math.round((end - start) / MINUTE_MS));
  const tripLine = trip ? (trip.lateMinutes > 0 ? `${summarizeLeavePlan(trip)}, about ${trip.lateMinutes} min late` : summarizeLeavePlan(trip)) : null;
  const marker = nowOnLine(now, leave, start, end);
  const TRIP_SHARE = 30; // % of the line
  const nowLeft = marker ? (marker.part === "commute" ? marker.at * TRIP_SHARE : (trip ? TRIP_SHARE : 0) + marker.at * (trip ? 100 - TRIP_SHARE : 100)) : null;

  return (
    <div className="mt-6">
      {/* Across, once the card is wide enough */}
      <div className="hidden @2xl:block">
        <div className="relative mt-5 h-3" aria-hidden>
          {/* How long, over the shift part of the line */}
          <span className="absolute bottom-full mb-1.5 -translate-x-1/2 text-xs font-semibold whitespace-nowrap tabular-nums" style={{ left: `${trip ? (TRIP_SHARE + 100) / 2 : 50}%` }}>
            {hours} shift
          </span>
          {trip && <span className="absolute top-1/2 left-0 h-0 -translate-y-1/2 border-t-2 border-dashed border-primary-foreground/55" style={{ width: `${TRIP_SHARE}%` }} />}
          <span className="absolute top-1/2 right-0 h-1.5 -translate-y-1/2 rounded-full bg-primary-foreground/25" style={{ left: trip ? `${TRIP_SHARE}%` : 0 }} />
          {marker?.part === "shift" && <span className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-primary-foreground" style={{ left: trip ? `${TRIP_SHARE}%` : 0, width: `${(nowLeft ?? 0) - (trip ? TRIP_SHARE : 0)}%` }} />}
          {trip && <span className="absolute top-1/2 left-0 size-3 -translate-y-1/2 rounded-full border-2 border-primary-foreground bg-primary" />}
          <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary-foreground" style={{ left: trip ? `${TRIP_SHARE}%` : "6px" }} />
          <span className="absolute top-1/2 right-0 size-3 -translate-y-1/2 rounded-full bg-primary-foreground" />
          {nowLeft != null && <span className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary-foreground ring-4 ring-primary-foreground/30" style={{ left: `${nowLeft}%` }} title="Now" />}
        </div>
        <div className="relative mt-3 flex text-sm">
          {trip && words && (
            <div className="min-w-0 pr-4" style={{ width: `${TRIP_SHARE}%` }}>
              <p className="text-xl leading-tight font-bold tabular-nums">{formatTime(words.at)}</p>
              <p className="font-medium">
                {words.verb} {words.place}
              </p>
              <p className={`truncate text-xs ${trip.lateMinutes > 0 ? "font-semibold" : ""}`}>{tripLine}</p>
              {alternative}
            </div>
          )}
          <div className="flex min-w-0 flex-1 justify-between gap-4">
            <div>
              <p className="text-xl leading-tight font-bold tabular-nums">{formatTime(shift.startTime)}</p>
              <p className="font-medium">Shift starts</p>
              {plan?.sameBuilding && words && <p className="text-xs">Head over from {words.place} by {formatTime(words.at)}</p>}
            </div>
            <div className="text-right">
              <p className="text-xl leading-tight font-bold tabular-nums">{formatTime(shift.endTime)}</p>
              <p className="font-medium">Ends</p>
            </div>
          </div>
        </div>
      </div>

      {/* Top to bottom on a phone or a narrow card: an itinerary */}
      <ol className="relative space-y-4 @2xl:hidden">
        <span aria-hidden className="absolute top-2 bottom-2 left-[5px] w-0.5 rounded-full bg-primary-foreground/30" />
        {trip && words && (
          <li className="relative flex gap-3.5 pl-0">
            <span aria-hidden className="relative mt-1.5 size-3 shrink-0 rounded-full border-2 border-primary-foreground bg-primary" />
            <div className="min-w-0">
              <p className="text-lg leading-tight font-bold tabular-nums">
                {formatTime(words.at)} <span className="text-base font-semibold">· {words.verb} {words.place}</span>
              </p>
              <p className={`text-xs ${trip.lateMinutes > 0 ? "font-semibold" : ""}`}>{tripLine}</p>
              {alternative}
            </div>
          </li>
        )}
        <li className="relative flex gap-3.5">
          <span aria-hidden className="relative mt-1.5 size-3 shrink-0 rounded-full bg-primary-foreground" />
          <div>
            <p className="text-lg leading-tight font-bold tabular-nums">
              {formatTime(shift.startTime)} – {formatTime(shift.endTime)}
            </p>
            <p className="text-xs font-medium">
              {hours} shift{marker?.part === "shift" ? `, ${formatCountdown(shift.endTime)} left` : ""}
            </p>
          </div>
        </li>
      </ol>
    </div>
  );
}

/** The next shift on any day: when to leave, the day as a line, the weather, the clock. */
function UpcomingShiftCard({ shift, now, isClockedIn }: { shift: Shift; now: number; isClockedIn: boolean }) {
  const user = useUser();
  const [busy, setBusy] = useState(false);
  const [from, setFrom] = useState<StartChoice>("auto");
  const [backTo, setBackTo] = useState<string | null>(null);
  const features = featuresOf(user);
  const { data: weather } = useFetch(() => (features.weather ? getShiftWeather(shift.id).catch(() => null) : Promise.resolve(null)), [shift.id, shift.startTime, features.weather]);

  const start = Date.parse(shift.startTime);
  const hasStarted = start <= now;
  const opensAt = start - CLOCK_IN_OPENS_MINUTES_BEFORE * MINUTE_MS;
  const role = jobRole(shift.job);
  const hasJobPin = shift.job.latitude != null;
  const canClockIn = features.timesheet && !isClockedIn && now >= opensAt;
  const wantsPlan = features.leaveBy && !hasStarted && !isClockedIn;
  const { data: plan, isLoading: planLoading } = useLeavePlan(shift, from, wantsPlan);

  const startClock = async () => {
    setBusy(true);
    try {
      await clockIn(shift.id);
      notify.success(`Clocked in at ${jobName(shift.job)}`);
    } catch (failure) {
      notify.error("Couldn’t clock in", { description: errorMessage(failure) });
    } finally {
      setBusy(false);
    }
  };

  const openShift = () => openSheet({ kind: "shift", shiftId: shift.id });
  const openRoute = () => openSheet(plan || (hasJobPin && user.homeLocation) ? { kind: "route", shiftId: shift.id, from } : hasJobPin ? { kind: "home" } : { kind: "job", jobId: shift.jobId });
  const status = isClockedIn
    ? `You’re clocked in, ${formatCountdown(shift.endTime)} left`
    : hasStarted
      ? `On now, ends in ${formatCountdown(shift.endTime)}`
      : `${formatDayLabel(new Date(start), new Date(now))}, starts in ${formatCountdown(shift.startTime)}`;
  const other = plan?.alternatives.includes("home") ? "home" : plan?.alternatives.includes("previousShift") ? "previousShift" : null;
  const alternative = other ? (
    <button
      type="button"
      onClick={() => {
        if (other === "home" && plan) setBackTo(plan.from.name);
        setFrom(other);
      }}
      className="mt-0.5 rounded text-xs font-semibold underline underline-offset-2"
    >
      {other === "home" ? "From home?" : `From ${backTo ?? "your shift before"}`}
    </button>
  ) : null;
  const routeLabel = plan ? "Route" : !hasJobPin ? "Pin the job to plan the trip" : !user.homeLocation ? "Add home to plan the trip" : "Plan the trip";
  const solid = "bg-primary-foreground text-primary shadow-[0_1px_2px_rgb(0_0_0/0.14),0_6px_16px_-8px_rgb(0_0_0/0.4)] pointer-fine:hover:shadow-[0_1px_2px_rgb(0_0_0/0.14),0_10px_22px_-8px_rgb(0_0_0/0.45)]";
  const quiet = "ring-1 ring-primary-foreground/35 ring-inset pointer-fine:hover:bg-primary-well";

  // Home's one loud element, filled with the theme colour. Every word on it is full-strength ink (a faded white on
  // the accent drops under 4.5:1): hierarchy comes from size and weight.
  return (
    <section
      aria-label="Next shift"
      className="@container mb-7 rounded-[1.25rem] bg-primary p-5 text-primary-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.16),0_1px_2px_rgb(0_0_0/0.12),0_12px_32px_-16px_rgb(0_0_0/0.35)] sm:p-6 **:focus-visible:outline-primary-foreground"
    >
      <div className="flex items-start gap-3">
        <button type="button" onClick={openShift} className="min-w-0 flex-1 rounded-lg text-left transition-[scale] duration-150 ease-out active:scale-[0.99]">
          <span className="block text-sm font-semibold tabular-nums">{status}</span>
          <span className="mt-1 line-clamp-2 text-3xl font-bold tracking-tight text-balance wrap-anywhere @3xl:text-4xl">{jobName(shift.job)}</span>
          {role && <span className="mt-0.5 block truncate text-base">{role}</span>}
        </button>
        {weather?.status === "ok" && (
          <button
            type="button"
            aria-label={`${formatDegrees(weather.atStart.temperature)}, ${weather.atStart.conditionLabel}. Opens the weather for this shift`}
            onClick={() => openSheet({ kind: "weather", shiftId: shift.id })}
            className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-primary-well px-3.5 text-base font-bold tabular-nums transition-[scale,background-color] duration-150 ease-out active:scale-95 pointer-fine:hover:bg-primary-well-hover"
          >
            <WeatherGlyph hour={weather.atStart} className="size-5" />
            {formatDegrees(weather.atStart.temperature)}
          </button>
        )}
      </div>

      {planLoading && wantsPlan && !plan ? (
        <div className="mt-6 flex h-16 items-center">
          <Spinner className="size-4.5" />
        </div>
      ) : (
        <DayLine shift={shift} plan={plan ?? null} now={now} alternative={alternative} />
      )}

      {/* The one loud button: the trip before the shift, the clock once it's time */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        {!isClockedIn ? (
          <button type="button" onClick={() => openSheet({ kind: "missed", shiftId: shift.id })} className="rounded-md py-1 text-sm font-semibold underline underline-offset-2">
            {hasStarted ? "Didn’t make it?" : "Can’t make it?"}
          </button>
        ) : (
          <span />
        )}
        <div className="flex flex-wrap items-center justify-end gap-2.5">
          {features.leaveBy && !hasStarted && !isClockedIn && (
            <button
              type="button"
              onClick={openRoute}
              className={`group flex h-11 items-center gap-2 rounded-full px-4.5 text-sm font-bold transition-[scale,box-shadow,background-color] duration-150 ease-out active:scale-[0.97] ${canClockIn ? quiet : solid}`}
            >
              {plan ? <Route aria-hidden className="size-4.5" /> : <Navigation aria-hidden className="size-4.5" />}
              {routeLabel}
              <ChevronRight aria-hidden className="size-4 transition-transform duration-150 ease-out pointer-fine:group-hover:translate-x-0.5" />
            </button>
          )}
          {canClockIn && (
            <button
              type="button"
              onClick={startClock}
              disabled={busy}
              aria-busy={busy || undefined}
              aria-label={`Clock in at ${jobName(shift.job)}`}
              className={`flex h-11 items-center gap-2 rounded-full px-5 text-sm font-bold transition-[scale,opacity,box-shadow] duration-150 ease-out active:scale-[0.97] disabled:opacity-70 ${solid}`}
            >
              {busy ? <Spinner className="size-4.5" /> : <Timer aria-hidden className="size-4.5" />}
              Clock in
            </button>
          )}
          {!canClockIn && features.timesheet && !isClockedIn && !hasStarted && <span className="text-xs font-medium tabular-nums">Clock in opens {formatTime(new Date(opensAt).toISOString())}</span>}
        </div>
      </div>
    </section>
  );
}

function Issues({ issues, now, className = "" }: { issues: Issue[]; now: number; className?: string }) {
  if (issues.length === 0) return null;
  return (
    <section aria-label="Schedule problems" className={className}>
      <h2 className="mb-2.5 flex items-center gap-2 text-sm font-semibold">
        Needs a look
        <span className="rounded-full bg-warning/20 px-1.5 text-xs font-semibold tabular-nums">{issues.length}</span>
      </h2>
      <div className="surface divide-y divide-border overflow-hidden">
        {issues.map((issue) => (
          <button key={issue.key} type="button" onClick={issue.open} className="flex w-full items-start gap-3 px-3.5 py-3 text-left row-hover">
            <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-warning-ink" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-pretty">{issue.text}</span>
              <span className="block text-xs text-muted-foreground">{formatDayLabel(new Date(issue.when), new Date(now))} · see how to fix it</span>
            </span>
            <ChevronRight aria-hidden className="mt-0.5 size-4 shrink-0 text-faint" />
          </button>
        ))}
      </div>
    </section>
  );
}

export function HomePage() {
  const user = useUser();
  const now = useNow();
  const [selected, setSelected] = useState(() => startOfDay(new Date()));
  usePickedDay(selected);

  const days = getWeekDays(selected);
  const weekStart = days[0];
  const weekEnd = addDays(weekStart, 7);

  // A day early, so a shift that began last night and ends this morning is on screen

  // The month board is a wide-screen thing; a phone always reads one week
  const isWide = useIsWide();
  const savedView = usePreference("homeView");
  const view = isWide ? savedView : "week";
  const features = featuresOf(user);
  const showShared = features.sharedOnHome;
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());

  const monthStart = new Date(selected.getFullYear(), selected.getMonth(), 1);
  const monthEnd = new Date(selected.getFullYear(), selected.getMonth() + 1, 1);
  // What the calendar shows: this week, or the month's whole grid (it starts and ends on week edges)
  const rangeStart = view === "month" ? addDays(monthStart, -monthStart.getDay()) : weekStart;
  const rangeEnd = view === "month" ? addDays(monthEnd, (7 - monthEnd.getDay()) % 7) : weekEnd;

  const week = useFetch(() => getMyShifts({ from: addDays(rangeStart, -1).toISOString(), to: rangeEnd.toISOString() }), [rangeStart.getTime(), rangeEnd.getTime()]);
  // Schedules other people share with you, for the same days. Their being unavailable never breaks your own Home.
  const shared = useFetch(async () => (showShared ? loadSharedSchedules(addDays(rangeStart, -1), rangeEnd) : []), [rangeStart.getTime(), rangeEnd.getTime(), showShared]);
  // The same people around now, whatever the calendar is turned to: for "Today" and their next shift
  const nearby = useFetch(async () => (showShared ? loadSharedSchedules(new Date(Date.now() - DAY_MS), new Date(Date.now() + LOOK_AHEAD_DAYS * DAY_MS)) : []), [showShared]);
  // From a day back, so a shift already in progress is found; then keep the ones not over yet
  const upcoming = useFetch(() => getMyShifts({ from: new Date(Date.now() - DAY_MS).toISOString() }));
  // Only to word the "nothing coming up" card: someone with recent shifts isn't new here.
  // Not taken from the week on screen, so the card doesn't change as the week is turned.
  const recent = useFetch(() => getMyShifts({ from: new Date(Date.now() - RECENT_DAYS * DAY_MS).toISOString(), to: new Date().toISOString() }));
  const current = useFetch(getCurrentEntry);
  const conflicts = useFetch(() => getConflicts().catch(() => null));
  // Finished shifts nobody clocked ("Add your hours?"). Re-asked when the features change:
  // "Always add my hours" empties it on the backend.
  const unlogged = useFetch(() => (features.timesheet ? getUnloggedShifts().catch(() => []) : Promise.resolve([])), [features.timesheet, features.autoHours]);

  const jobs = useMyJobs();
  const welcomeSeen = usePreference("welcomeSeen");
  const guidePreference = usePreference("gettingStarted");

  // A brand-new account (no job yet) gets the welcome once on this browser. Marked seen
  // as it opens, so a re-render can't open a second one; people who already use the app never see it.
  // It waits for any open panel (sign-up's Verify Your Email) to close, so it never lands under one.
  const isPanelOpen = useOpenSheets().length > 0;
  useEffect(() => {
    if (jobs.data?.length !== 0 || welcomeSeen === "yes" || isPanelOpen) return;
    setPreference("welcomeSeen", "yes");
    openSheet({ kind: "welcome" });
  }, [jobs.data?.length, welcomeSeen, isPanelOpen]);

  useShiftsChanged(() => {
    week.refetch();
    upcoming.refetch();
    recent.refetch();
    conflicts.refetch();
    unlogged.refetch();
  });
  useTimesheetChanged(() => {
    current.refetch();
    unlogged.refetch();
  });

  // Missed shifts never make the card: the user isn't going
  const next = upcoming.data?.find((shift) => !shift.missedReason && Date.parse(shift.endTime) > now) ?? null;
  const hasNothingUpcoming = upcoming.data !== null && !next;

  // Each step is read from the data, so a tick means it's really done
  const progress = {
    hasJob: !!jobs.data?.length,
    hasShift: !!(upcoming.data?.length || recent.data?.length || week.data?.length),
    // Steps for a feature that's switched off are left out (undefined)
    hasHome: features.leaveBy ? !!user.homeLocation : undefined,
    hasClockedIn: features.timesheet ? !!current.data || !!recent.data?.some((shift) => shift.timeEntries?.length) : undefined,
  };
  // Waits for everything it reads, so the card never appears and then vanishes
  const showGuide = guidePreference === "shown" && !Object.values(progress).every((done) => done !== false) && jobs.data !== null && upcoming.data !== null && recent.data !== null;

  const dayStart = selected.getTime();
  const dayEnd = addDays(selected, 1).getTime();
  const dayShifts = week.data?.filter((shift) => Date.parse(shift.startTime) < dayEnd && Date.parse(shift.endTime) > dayStart) ?? [];
  // For copying and counting: only shifts that start inside this week (the list is padded by a day)
  const ownWeek = week.data?.filter((shift) => Date.parse(shift.startTime) >= weekStart.getTime() && Date.parse(shift.startTime) < weekEnd.getTime()) ?? [];

  const people: BoardPerson[] = shared.data?.length
    ? [{ id: ME, name: "You", colour: "var(--primary)", isYou: true }, ...shared.data.map((list, index) => ({ id: list.owner.id, name: list.owner.name.split(" ")[0], colour: PERSON_COLOURS[index % PERSON_COLOURS.length], isYou: false }))]
    : [];
  const shownPeople = people.filter((person) => !hidden.has(person.id));
  const entries: BoardEntry[] = [
    ...(hidden.has(ME)
      ? []
      : (week.data ?? [])
          .filter((shift) => Date.parse(shift.startTime) >= rangeStart.getTime())
          .map((shift) => ({ key: shift.id, personId: ME, startTime: shift.startTime, endTime: shift.endTime, name: jobName(shift.job), colour: shift.job.color, missed: !!shift.missedReason, open: () => openSheet({ kind: "shift", shiftId: shift.id }) }))),
    ...(shared.data ?? [])
      .filter((list) => !hidden.has(list.owner.id))
      .flatMap((list) => {
        const owner = list.owner.name.split(" ")[0];
        return list.shifts.map((shift) => ({
          key: `${list.owner.id}-${shift.id}`,
          startTime: shift.startTime,
          endTime: shift.endTime,
          name: jobName(shift.job),
          colour: shift.job.color,
          personId: list.owner.id,
          open: () => openSheet({ kind: "shared", ownerId: list.owner.id, ownerName: owner, date: new Date(shift.startTime) }),
        }));
      }),
  ].sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime));
  // On a phone: what the others are doing on the chosen day, under your own shifts
  const othersToday = (shared.data ?? [])
    .filter((list) => !hidden.has(list.owner.id))
    .map((list) => ({ owner: list.owner, shifts: list.shifts.filter((shift) => Date.parse(shift.startTime) < dayEnd && Date.parse(shift.endTime) > dayStart) }))
    .filter((list) => list.shifts.length > 0);

  const togglePerson = (id: string) =>
    setHidden((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const isPastWeek = weekEnd.getTime() <= now;

  const issues: Issue[] = [
    ...(conflicts.data?.overlaps.map((pair) => ({ key: `o-${pair.first.id}-${pair.second.id}`, text: `${jobName(pair.first.job)} and ${jobName(pair.second.job)} overlap`, when: pair.first.startTime, open: () => openSheet({ kind: "conflict", conflict: "overlap", fromId: pair.first.id, toId: pair.second.id }) })) ?? []),
    ...(conflicts.data?.travel.map((pair) => ({
      key: `t-${pair.fromShift.id}-${pair.toShift.id}`,
      text: pair.severity === "late" ? `About ${pair.lateByMinutes} min late to ${jobName(pair.toShift.job)} by ${commuteLabel(pair.mode)}` : `Only ${pair.slackMinutes} min to spare getting to ${jobName(pair.toShift.job)}`,
      when: pair.toShift.startTime,
      open: () => openSheet({ kind: "conflict", conflict: "travel", fromId: pair.fromShift.id, toId: pair.toShift.id }),
    })) ?? []),
  ];

  const todayStart = startOfDay(new Date(now)).getTime();
  const isToday = (shift: { startTime: string; endTime: string }) => Date.parse(shift.startTime) < todayStart + DAY_MS && Date.parse(shift.endTime) > todayStart;
  // Only when someone shares with you: alone, the next-shift card already says all of this
  const todayPeople: PersonToday[] = nearby.data?.length
    ? [
        { id: ME, name: "You", colour: "var(--primary)", today: (upcoming.data ?? []).filter((shift) => !shift.missedReason && isToday(shift)), next },
        ...nearby.data.map((list, index) => {
          const name = list.owner.name.split(" ")[0];
          return {
            id: list.owner.id,
            name,
            colour: PERSON_COLOURS[index % PERSON_COLOURS.length],
            today: list.shifts.filter(isToday),
            next: list.shifts.find((shift) => Date.parse(shift.endTime) > now) ?? null,
            open: () => openSheet({ kind: "shared", ownerId: list.owner.id, ownerName: name }),
          };
        }),
      ].filter((person) => !hidden.has(person.id))
    : [];
  // After today, everyone together — only worth a list when someone else's shifts are in it
  const comingUp: ComingUp[] = todayPeople.length
    ? [
        ...(hidden.has(ME) ? [] : (upcoming.data ?? []).filter((shift) => !shift.missedReason).map((shift) => ({ key: shift.id, startTime: shift.startTime, endTime: shift.endTime, name: jobName(shift.job), colour: shift.job.color, open: () => openSheet({ kind: "shift", shiftId: shift.id }) }))),
        ...(nearby.data ?? [])
          .filter((list) => !hidden.has(list.owner.id))
          .flatMap((list) => {
            const owner = list.owner.name.split(" ")[0];
            return list.shifts.map((shift) => ({
              key: `${list.owner.id}-${shift.id}`,
              startTime: shift.startTime,
              endTime: shift.endTime,
              name: jobName(shift.job),
              colour: shift.job.color,
              owner,
              open: () => openSheet({ kind: "shared", ownerId: list.owner.id, ownerName: owner, date: new Date(shift.startTime) }),
            }));
          }),
      ]
        .filter((entry) => Date.parse(entry.startTime) >= todayStart + DAY_MS)
        .sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime))
        .slice(0, COMING_UP)
    : [];
  const weekLabel = `${shortDate(weekStart)} – ${shortDate(days[6])}`;
  const isThisWeek = days.some((day) => isSameDay(day, new Date(now)));
  const isThisMonth = monthStart.getFullYear() === new Date(now).getFullYear() && monthStart.getMonth() === new Date(now).getMonth();
  const monthLabel = monthStart.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const addOn = (day: Date) => openSheet({ kind: "shift", date: day });

  return (
    <>
      <PageHeader
        eyebrow={new Date(now).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
        title={`${greeting(new Date(now).getHours())}, ${user.name.split(" ")[0]}`}
        actions={
          // The empty card below already offers both; no need to say it twice
          !hasNothingUpcoming && (
            <>
              <Button variant="secondary" aria-label="Scan a schedule" icon={<ScanLine aria-hidden className="size-4" />} onClick={() => openSheet({ kind: "scan" })}>
                <span className="hidden sm:inline">Scan</span>
              </Button>
              <Button aria-label="Add a shift" className="md:hidden" icon={<Plus aria-hidden className="size-4" />} onClick={() => openSheet({ kind: "shift", date: selected })}>
                <span className="hidden sm:inline">Add Shift</span>
              </Button>
            </>
          )
        }
      />

      {current.data && <ClockedInCard entry={current.data} now={now} />}

      {showGuide && <GettingStarted progress={progress} />}

      {/* The two things about right now, side by side: your next shift, and who is working today */}
      <div className={`mb-7 grid items-stretch gap-6 ${todayPeople.length ? "lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_23rem]" : ""}`}>
        <div className="flex min-w-0 flex-col *:mb-0! *:flex-1">
          {upcoming.error ? (
            <div className="mb-7">
              <LoadError message={upcoming.error} onRetry={upcoming.retry} />
            </div>
          ) : upcoming.data === null || (!next && recent.data === null && !recent.error) ? (
            // Waits for `recent` too when nothing is coming up, so the banner never flips to the strip
            <div className="mb-7">
              <SkeletonRows rows={1} className="h-44" />
            </div>
          ) : next ? (
            <UpcomingShiftCard shift={next} now={now} isClockedIn={!!current.data} />
          ) : recent.data?.length || nearby.data?.length ? (
            <NoShiftsStrip hadShifts={!!recent.data?.length} />
          ) : showGuide ? null : (
            <div className="mb-7">
              <EmptyState
                icon={CalendarPlus}
                title="No shifts coming up"
                action={
                  <>
                    <Button icon={<Plus aria-hidden className="size-4" />} onClick={() => openSheet({ kind: "shift" })}>
                      Add Shift
                    </Button>
                    <Button variant="secondary" icon={<ScanLine aria-hidden className="size-4" />} onClick={() => openSheet({ kind: "scan" })}>
                      Scan Schedule
                    </Button>
                  </>
                }
              >
                Add a shift yourself, or scan a photo of your schedule and we’ll read the shifts from it.
              </EmptyState>
            </div>
          )}

        </div>
        {/* A phone keeps one column for what matters most: the day strip and "Coming up" below already name everyone's shifts */}
        <TodayCard people={todayPeople} now={now} className="max-md:hidden" />
      </div>

      {!!unlogged.data?.length && <UnloggedHoursCard items={unlogged.data} now={now} />}

      <Issues issues={issues} now={now} className="mb-7" />

          <section aria-label={view === "month" ? monthLabel : "This week"}>
            <div className="mb-3 flex items-center gap-3">
              {view === "month" ? (
                <PeriodNav
                  className="min-w-0 flex-1"
                  label={monthLabel}
                  onPrevious={() => setSelected(new Date(selected.getFullYear(), selected.getMonth() - 1, 1))}
                  onNext={() => setSelected(new Date(selected.getFullYear(), selected.getMonth() + 1, 1))}
                  onToday={isThisMonth ? undefined : () => setSelected(startOfDay(new Date()))}
                />
              ) : (
                <PeriodNav
                  className="min-w-0 flex-1"
                  label={weekLabel}
                  context={isThisWeek ? "This week" : undefined}
                  onPrevious={() => setSelected((day) => addDays(day, -7))}
                  onNext={() => setSelected((day) => addDays(day, 7))}
                  onToday={isThisWeek ? undefined : () => setSelected(startOfDay(new Date()))}
                />
              )}
              <div className="hidden w-36 shrink-0 md:block">
                <SegmentedControl label="Calendar view" options={VIEWS} value={savedView} onChange={(next) => setPreference("homeView", next)} />
              </div>
            </div>

            {people.length > 0 && <PeopleFilter people={people} hidden={hidden} onToggle={togglePerson} />}

            {week.error ? (
              <LoadError message={week.error} onRetry={week.retry} />
            ) : week.data === null ? (
              <SkeletonRows rows={1} className="h-52" />
            ) : (
              <>
                <div className="hidden md:block">
                  {view === "month" ? (
                    <MonthBoard
                      monthStart={monthStart}
                      people={shownPeople}
                      entries={entries}
                      now={now}
                      onAdd={addOn}
                      onOpenDay={(day) => {
                        // "+2 more": the week view has room for every shift of that day
                        setSelected(day);
                        setPreference("homeView", "week");
                      }}
                    />
                  ) : (
                    <WeekBoard days={days} people={shownPeople} entries={entries} now={now} onAdd={addOn} />
                  )}
                </div>

                {/* A phone can't fit seven columns: pick a day, then read it */}
                <div className="md:hidden">
                  <div role="group" aria-label="Day" className="mb-4 grid grid-cols-7 gap-1">
                    {days.map((day) => {
                      const isOn = isSameDay(day, selected);
                      const isToday = isSameDay(day, new Date(now));
                      // Everyone shown on the calendar: with people sharing, a dot is the person's colour (the chips above say whose); alone, the job's
                      const onDay = entries.filter((entry) => isSameDay(new Date(entry.startTime), day));
                      const colours = [...new Set(onDay.map((entry) => (people.length ? (people.find((person) => person.id === entry.personId)?.colour ?? entry.colour) : entry.colour)))].slice(0, 3);
                      return (
                        <button
                          key={day.getTime()}
                          type="button"
                          aria-pressed={isOn}
                          // The dots are drawn for the eye; the count is said for the ear
                          aria-label={`${day.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}${onDay.length ? `, ${onDay.length} shift${onDay.length === 1 ? "" : "s"}` : ""}`}
                          onClick={() => setSelected(day)}
                          className={`flex h-16 flex-col items-center justify-center gap-0.5 rounded-xl tabular-nums transition-[scale,background-color] duration-150 ease-out active:scale-95 ${isOn ? "bg-card shadow-[0_0_0_1.5px_var(--primary)]" : ""}`}
                        >
                          <span className={`text-2xs ${isToday ? "font-semibold text-primary" : "text-muted-foreground"}`}>{day.toLocaleDateString("en-US", { weekday: "short" })}</span>
                          <span className={`text-base ${isOn || isToday ? "font-semibold" : ""}`}>{day.getDate()}</span>
                          <span aria-hidden className="flex h-1.5 gap-0.5">
                            {colours.map((colour) => (
                              <span key={colour} className="size-1.5 rounded-full" style={{ backgroundColor: colour }} />
                            ))}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <h2 className="mb-2 text-sm font-semibold">{formatDayLabel(selected, new Date(now))}</h2>
                  {dayShifts.length === 0 ? (
                    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-border-strong px-4 py-4">
                      <p className="flex-1 text-sm text-muted-foreground">{dayEnd <= now ? "You had no shifts that day." : `Nothing on ${selected.toLocaleDateString("en-US", { weekday: "long" })} yet.`}</p>
                    </div>
                  ) : (
                    <ShiftList>
                      {dayShifts.map((shift) => (
                        <ShiftRow key={shift.id} shift={shift} isNow={isHappeningNow(shift, now)} onClick={() => openSheet({ kind: "shift", shiftId: shift.id })} />
                      ))}
                    </ShiftList>
                  )}
                  {othersToday.map((list) => (
                    <div key={list.owner.id} className="mt-4">
                      <h3 className="mb-2 text-sm font-semibold">{list.owner.name.split(" ")[0]}</h3>
                      <ShiftList>
                        {list.shifts.map((shift) => (
                          <ShiftRow key={shift.id} shift={shift} isNow={isHappeningNow(shift, now)} onClick={() => openSheet({ kind: "shared", ownerId: list.owner.id, ownerName: list.owner.name.split(" ")[0], date: new Date(shift.startTime) })} />
                        ))}
                      </ShiftList>
                    </div>
                  ))}
                </div>

                {view === "week" && ownWeek.length === 0 && !isPastWeek && <p className="mt-3 hidden text-sm text-muted-foreground md:block">You have nothing scheduled this week yet. Point at a day and press + to add a shift on it.</p>}
              </>
            )}
          </section>

      {/* What can wait sits under the calendar: what is next, the totals, and the copy shortcut */}
      <div className="mt-8 grid items-stretch gap-6 md:grid-cols-2 xl:grid-cols-3">
          {/* A phone keeps Home to what the phone app's Home has; the totals live on Calendar and Pay Summary */}
          <div className="max-md:hidden md:contents">
            <ComingUpCard entries={comingUp} now={now} />

            {view === "month" ? (
              <PeriodSummary from={monthStart} to={monthEnd} title={`${monthStart.toLocaleDateString("en-US", { month: "long" })} in numbers`} showBreakdown={false} />
            ) : (
              <PeriodSummary from={weekStart} to={weekEnd} title={isThisWeek ? "This week in numbers" : `${weekLabel} in numbers`} showBreakdown={false} />
            )}
          </div>

          {view === "week" && ownWeek.length > 0 && !isPastWeek && (
            // The phone app's row: asked as a question, with what it does spelled out
            <div className="surface flex items-center gap-3 p-3.5 md:hidden">
              <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/12 text-primary">
                <Repeat className="size-4.5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">Same shifts next week?</p>
                <p className="text-xs text-muted-foreground">
                  Copy {ownWeek.length === 1 ? "this shift" : `these ${ownWeek.length} shifts`} to {shortDate(addDays(weekStart, 7))} – {shortDate(addDays(weekStart, 13))}
                </p>
              </div>
              <Button variant="ghost" size="sm" aria-label="Copy this week’s shifts to next week" onClick={() => openSheet({ kind: "copyWeek", shifts: ownWeek, weekStart })}>
                Copy
              </Button>
            </div>
          )}

          {view === "week" && ownWeek.length > 0 && !isPastWeek && (
            <section aria-label="Copy this week" className="flex flex-col max-md:hidden">
              <h2 className="mb-2.5 text-sm font-semibold">Same shifts next week?</h2>
              <div className="surface flex flex-1 flex-col items-start gap-3 p-4">
                <p className="text-sm text-pretty text-muted-foreground">
                  Copy {ownWeek.length === 1 ? "this week’s shift" : `these ${ownWeek.length} shifts`} to {shortDate(addDays(weekStart, 7))} – {shortDate(addDays(weekStart, 13))}. You’ll see them first, to change or remove any.
                </p>
                <Button variant="secondary" className="mt-auto" onClick={() => openSheet({ kind: "copyWeek", shifts: ownWeek, weekStart })}>
                  Review and Copy
                </Button>
              </div>
            </section>
          )}
      </div>
    </>
  );
}
