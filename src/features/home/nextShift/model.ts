"use client";

import { useState } from "react";
import type { Shift } from "@/interfaces/shift.d";
import { errorMessage } from "@/lib/api";
import { getLeavePlan, summarizeLeavePlan, type LeavePlan, type StartChoice } from "@/lib/commute";
import { formatCountdown, formatTime } from "@/lib/dateUtils";
import { featuresOf } from "@/lib/features";
import { formatDayLabel } from "@/lib/inputs";
import { jobName, jobRole } from "@/lib/jobLabels";
import { notify } from "@/lib/notify";
import { useUser } from "@/lib/session";
import { openSheet } from "@/lib/sheets";
import { formatDuration } from "@/lib/shiftTime";
import { clockIn, CLOCK_IN_OPENS_MINUTES_BEFORE } from "@/lib/timesheet";
import { useFetch } from "@/lib/useFetch";
import { formatDegrees, getShiftWeather, type WeatherHour } from "@/lib/weather";

// Everything Home's next-shift card can say, worked out once. Each card style
// (styles.tsx) is only a layout of this: the same facts, the same actions, every
// state (trip not set up, clock-in open, during the shift, running late) handled here.

const MINUTE_MS = 60000;
const LEAVE_SOON_MINUTES = 15;
/** The ring and progress fill over the last 3 hours before leaving */
const LEAVE_WINDOW_MINUTES = 180;

export type Phase = "before" | "started" | "clockedIn";
export type Urgency = "onTrack" | "leaveSoon" | "late";

export interface Trip {
  /** "Leave", "Leave as it ends", "Head over" */
  verb: string;
  /** "home", or the shift before's workplace */
  place: string;
  at: string;
  minutes: number;
  mode: LeavePlan["mode"];
  /** Transit lines, in order ("103", "8", "4"); empty when driving or walking */
  lines: string[];
  /** "66 min by transit · 103 › 8 › 4" */
  summary: string;
  lateMinutes: number;
  sameBuilding: boolean;
}

export interface NextShiftView {
  /** This moment, for cards that draw it (the clock, the stepper) */
  now: string;
  /** For a calendar-style date block: "Tue", 15, "Dec" */
  date: { weekday: string; day: number; month: string };
  /** The shift after this one on the same day, for two-job days */
  then: { job: string; span: string } | null;
  job: string;
  role: string | null;
  jobColor: string;
  /** "Today", "Tomorrow", "Tue" */
  day: string;
  start: string;
  end: string;
  /** "8h" */
  hours: string;
  phase: Phase;
  /** "6h 53m" until it starts / ends */
  untilStart: string;
  untilEnd: string;
  /** The trip there, or why there isn't one */
  trip: Trip | null;
  tripState: "ready" | "loading" | "setup" | "off";
  /** What the setup button says when the trip can't be planned yet */
  setupLabel: string;
  /** "1h 12m" until leaving; null once it's time (or there's no trip) */
  untilLeave: string | null;
  /** 0–1: how far through the last 3 hours before leaving (the ring); 1 at the leave time */
  leaveProgress: number;
  /** 0–1 through the shift, once it has started */
  shiftProgress: number;
  urgency: Urgency;
  weather: { degrees: string; label: string; hour: Pick<WeatherHour, "condition" | "isDay">; advice: { title: string; detail: string } | null } | null;
  canClockIn: boolean;
  clockingIn: boolean;
  /** "8:50 AM" while clock-in hasn't opened yet (with the timesheet on) */
  clockInOpensAt: string | null;
  /** "From home?" — the other starting point, for this shift only */
  alternative: { label: string; choose: () => void } | null;
  open: { route: () => void; shift: () => void; missed: () => void; weather: () => void };
  clockIn: () => void;
}

/** The one big moment a card leads with: when to leave, when it starts, or when it ends. */
export const headline = (view: NextShiftView) =>
  view.phase !== "before"
    ? { label: "Ends", time: view.end, until: `in ${view.untilEnd}` }
    : view.trip
      ? { label: `${view.trip.verb === "Leave" ? `Leave ${view.trip.place} by` : view.trip.verb}`, time: view.trip.at, until: view.untilLeave ? `in ${view.untilLeave}` : "now" }
      : { label: "Starts", time: view.start, until: `in ${view.untilStart}` };

/**
 * The card's one loud action: clock in once it opens; before that the trip (or setting it
 * up); during the shift, its details. Every style uses this, so the button always says
 * the same thing for the same moment.
 */
export const primaryAction = (view: NextShiftView): { label: string; short: string; run: () => void; kind: "clock" | "route" | "setup" | "shift" } | null => {
  if (view.canClockIn) return { label: "Clock in", short: "Clock in", run: view.clockIn, kind: "clock" };
  if (view.phase === "before" && view.tripState === "ready") return { label: "Open route", short: "Route", run: view.open.route, kind: "route" };
  if (view.phase === "before" && view.tripState === "setup") return { label: view.setupLabel, short: "Set up", run: view.open.route, kind: "setup" };
  if (view.phase !== "before") return { label: "Shift details", short: "Details", run: view.open.shift, kind: "shift" };
  return null;
};

/** "Can't make it?" until the shift has started; "Didn't make it?" during it; nothing while clocked in. */
export const missedLabel = (view: NextShiftView) => (view.phase === "clockedIn" ? null : view.phase === "started" ? "Didn’t make it?" : "Can’t make it?");

const tripOf = (plan: LeavePlan): Trip => {
  const verb = plan.sameBuilding ? "Head over" : plan.leavesAsShiftEnds ? "Leave as it ends" : "Leave";
  const place = plan.sameBuilding || plan.leavesAsShiftEnds || plan.from.kind === "previousShift" ? plan.from.name : "home";
  return {
    verb,
    place,
    at: plan.sameBuilding ? plan.arriveBy : plan.leaveAt,
    minutes: plan.travelMinutes,
    mode: plan.mode,
    lines: plan.lines,
    summary: plan.sameBuilding ? `Same building as ${plan.from.name}` : summarizeLeavePlan(plan),
    lateMinutes: plan.lateMinutes,
    sameBuilding: !!plan.sameBuilding,
  };
};

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** The next shift as every card style needs it. */
export function useNextShiftView({ shift, now, isClockedIn, after = null }: { shift: Shift; now: number; isClockedIn: boolean; after?: Shift | null }): NextShiftView {
  const user = useUser();
  const features = featuresOf(user);
  const [from, setFrom] = useState<StartChoice>("auto");
  const [backTo, setBackTo] = useState<string | null>(null);
  const [clockingIn, setClockingIn] = useState(false);

  const start = Date.parse(shift.startTime);
  const end = Date.parse(shift.endTime);
  const phase: Phase = isClockedIn ? "clockedIn" : start <= now ? "started" : "before";
  const wantsTrip = features.leaveBy && phase === "before";
  const hasJobPin = shift.job.latitude != null;

  const { data: plan, isLoading } = useFetch(
    () => (wantsTrip ? getLeavePlan(shift.id, from).catch(() => null) : Promise.resolve(null)),
    [shift.id, from, wantsTrip, shift.startTime, user.commuteMode, user.arrivalBufferMinutes, user.homeLocation?.address],
  );
  const { data: weather } = useFetch(() => (features.weather ? getShiftWeather(shift.id).catch(() => null) : Promise.resolve(null)), [shift.id, shift.startTime, features.weather]);

  const trip = plan ? tripOf(plan) : null;
  const tripState = !wantsTrip ? "off" : trip ? "ready" : isLoading ? "loading" : "setup";
  const leaveAt = trip ? Date.parse(trip.at) : null;
  const minutesToLeave = leaveAt != null ? (leaveAt - now) / MINUTE_MS : null;
  const opensAt = start - CLOCK_IN_OPENS_MINUTES_BEFORE * MINUTE_MS;
  const canClockIn = features.timesheet && phase !== "clockedIn" && now >= opensAt && now < end;
  const urgency: Urgency = trip && (trip.lateMinutes > 0 || (minutesToLeave != null && minutesToLeave < 0)) ? "late" : minutesToLeave != null && minutesToLeave <= LEAVE_SOON_MINUTES ? "leaveSoon" : "onTrack";
  const other = plan?.alternatives.includes("home") ? "home" : plan?.alternatives.includes("previousShift") ? "previousShift" : null;

  const routeOrSetup = () =>
    openSheet(plan || (hasJobPin && user.homeLocation) ? { kind: "route", shiftId: shift.id, from } : hasJobPin ? { kind: "home" } : { kind: "job", jobId: shift.jobId });

  const runClockIn = async () => {
    setClockingIn(true);
    try {
      await clockIn(shift.id);
      notify.success(`Clocked in at ${jobName(shift.job)}`);
    } catch (failure) {
      notify.error("Couldn’t clock in", { description: errorMessage(failure) });
    } finally {
      setClockingIn(false);
    }
  };

  const startDate = new Date(start);
  const sameDay = after && new Date(after.startTime).toDateString() === startDate.toDateString();
  return {
    now: new Date(now).toISOString(),
    date: { weekday: startDate.toLocaleDateString("en-US", { weekday: "short" }), day: startDate.getDate(), month: startDate.toLocaleDateString("en-US", { month: "short" }) },
    then: after && sameDay ? { job: jobName(after.job), span: `${formatTime(after.startTime)} – ${formatTime(after.endTime)}` } : null,
    job: jobName(shift.job),
    role: jobRole(shift.job),
    jobColor: shift.job.color,
    day: formatDayLabel(new Date(start), new Date(now)),
    start: shift.startTime,
    end: shift.endTime,
    hours: formatDuration(Math.round((end - start) / MINUTE_MS)),
    phase,
    untilStart: formatCountdown(shift.startTime),
    untilEnd: formatCountdown(shift.endTime),
    trip,
    tripState,
    setupLabel: !hasJobPin ? "Pin the job to plan the trip" : !user.homeLocation ? "Add home to plan the trip" : "Plan the trip",
    untilLeave: minutesToLeave != null && minutesToLeave > 0 ? formatCountdown(new Date(leaveAt!).toISOString()) : null,
    leaveProgress: minutesToLeave == null ? 0 : clamp(1 - minutesToLeave / LEAVE_WINDOW_MINUTES),
    shiftProgress: phase === "before" ? 0 : clamp((now - start) / (end - start)),
    urgency,
    weather:
      weather?.status === "ok"
        ? { degrees: formatDegrees(weather.atStart.temperature), label: weather.atStart.conditionLabel, hour: weather.atStart, advice: weather.advice.find((item) => item.kind !== "fine") ?? weather.advice[0] ?? null }
        : null,
    canClockIn,
    clockingIn,
    clockInOpensAt: features.timesheet && phase === "before" && !canClockIn ? formatTime(new Date(opensAt).toISOString()) : null,
    alternative: other
      ? {
          label: other === "home" ? "From home?" : `From ${backTo ?? "your shift before"}?`,
          choose: () => {
            if (other === "home" && plan) setBackTo(plan.from.name);
            setFrom(other);
          },
        }
      : null,
    open: {
      route: routeOrSetup,
      shift: () => openSheet({ kind: "shift", shiftId: shift.id }),
      missed: () => openSheet({ kind: "missed", shiftId: shift.id }),
      weather: () => openSheet({ kind: "weather", shiftId: shift.id }),
    },
    clockIn: () => void runClockIn(),
  };
}

/** A made-up next shift for the Settings previews — today, 9 to 5, leave at 7:38 — with every style showing the same facts. */
export const sampleView = (today = new Date()): NextShiftView => {
  const at = (hour: number, minute = 0) => {
    const date = new Date(today);
    date.setHours(hour, minute, 0, 0);
    return date.toISOString();
  };
  const none = () => undefined;
  return {
    now: at(6, 26),
    date: { weekday: today.toLocaleDateString("en-US", { weekday: "short" }), day: today.getDate(), month: today.toLocaleDateString("en-US", { month: "short" }) },
    then: { job: "International Clothiers", span: "6:00 PM – 9:00 PM" },
    job: "Boathouse",
    role: "FT Keyholder",
    jobColor: "#6b8f71",
    day: "Today",
    start: at(9),
    end: at(17),
    hours: "8h",
    phase: "before",
    untilStart: "2h 34m",
    untilEnd: "10h 34m",
    trip: { verb: "Leave", place: "home", at: at(7, 38), minutes: 66, mode: "TRANSIT", lines: ["103", "8", "4"], summary: "66 min by transit · 103 › 8 › 4", lateMinutes: 0, sameBuilding: false },
    tripState: "ready",
    setupLabel: "Plan the trip",
    untilLeave: "1h 12m",
    leaveProgress: 0.6,
    shiftProgress: 0,
    urgency: "onTrack",
    weather: { degrees: "2°", label: "Cloudy", hour: { condition: "cloudy", isDay: true }, advice: { title: "Cold out", detail: "Wear a warm jacket for the walk to the stop." } },
    canClockIn: false,
    clockingIn: false,
    clockInOpensAt: "8:50 AM",
    alternative: null,
    open: { route: none, shift: none, missed: none, weather: none },
    clockIn: none,
  };
};
