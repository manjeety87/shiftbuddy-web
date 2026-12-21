"use client";

import { ImageUp } from "lucide-react";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { Buddy } from "@/components/Buddy";
import { Button } from "@/components/ui/Button";
import { FormError, TextField } from "@/components/ui/Field";
import { Sheet, type SheetHandle } from "@/components/ui/Sheet";
import { errorMessage, HttpError } from "@/lib/api";
import { askAboutClashes, getBulkClashes } from "@/lib/conflicts";
import { emitEmailImportsChanged, setEmailImportStatus } from "@/lib/emailImport";
import { useSaveKey } from "@/lib/saveKey";
import { notify } from "@/lib/notify";
import { extractShiftsFromImage, getScanUsage } from "@/lib/ocr";
import { useUser } from "@/lib/session";
import { openSheet } from "@/lib/sheets";
import { createShiftsBulk } from "@/lib/shifts";
import { formatDuration, resolveShiftRange, toShiftTimes } from "@/lib/shiftTime";
import { useFetch } from "@/lib/useFetch";
import { useMyJobs } from "@/lib/useMyJobs";
import type { Job } from "@/interfaces/job.d";
import type { ExtractedShift } from "@/interfaces/shift.d";
import { ReviewTable, type Draft } from "./ReviewTable";

/** Rows to check: the suggested job, or the only one there is */
const toDrafts = (shifts: ExtractedShift[], jobs: Job[] | null | undefined): Draft[] =>
  shifts.map((shift, key) => ({ key, jobId: shift.suggestedJobId ?? (jobs?.length === 1 ? jobs[0].id : null), times: toShiftTimes(shift.startTime, shift.endTime), notes: shift.notes, needsReview: shift.needsReview }));

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

/**
 * Photo of a schedule → the shifts in it → check them → save. Nothing is saved
 * until the last step, and every row can be corrected or removed first.
 */
/** Shifts read from a forwarded email (Home's "From your email"): the panel opens on its review step */
export interface FromEmail {
  importId: string;
  sender: string;
  shifts: ExtractedShift[];
}

export function ScanSheet({ onClose, fromEmail }: { onClose: () => void; fromEmail?: FromEmail }) {
  const sheet = useRef<SheetHandle>(null);
  const saveKey = useSaveKey();
  const picker = useRef<HTMLInputElement>(null);
  const user = useUser();
  const { data: jobs } = useMyJobs();
  // Only information: when it can't be loaded nothing is shown, and the backend still has the last word
  const { data: usage, refetch: countAgain } = useFetch(getScanUsage);
  const noneLeft = usage?.left === 0;
  const [name, setName] = useState(user.name);
  const [image, setImage] = useState<File | null>(null);
  const [rawDrafts, setDrafts] = useState<Draft[] | null>(() => (fromEmail ? toDrafts(fromEmail.shifts, jobs) : null));
  // Jobs can load after the panel opened on an email's rows: a row with no job gets the only one there is
  const onlyJob = jobs?.length === 1 ? jobs[0].id : null;
  const drafts = onlyJob ? (rawDrafts?.map((row) => (row.jobId ? row : { ...row, jobId: onlyJob })) ?? null) : rawDrafts;
  // The stronger readers were busy: the quick one can miss a shift, so the panel says so
  const [quickRead, setQuickRead] = useState(false);
  const [busy, setBusy] = useState<"read" | "save" | null>(null);
  const [error, setError] = useState<string | null>(null);
  // A read that came back empty or failed gets Buddy's "sorry" instead of a bare red line
  const [readMiss, setReadMiss] = useState<"none" | "failed" | null>(null);
  // The read in progress, so closing can stop it instead of leaving it running unseen
  const reading = useRef<AbortController | null>(null);
  useEffect(() => () => reading.current?.abort(), []);
  const [dragging, setDragging] = useState(false);

  const choose = (file: File | undefined) => {
    if (!file) return;
    setReadMiss(null);
    if (!file.type.startsWith("image/")) return setError("Choose a photo or screenshot (JPG or PNG).");
    if (file.size > MAX_IMAGE_BYTES) return setError("That image is over 8 MB. Try a screenshot or a smaller photo.");
    setError(null);
    setImage(file);
  };

  const drop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    choose(event.dataTransfer.files[0]);
  };

  const read = async () => {
    if (!image) return;
    setBusy("read");
    setError(null);
    setReadMiss(null);
    const controller = new AbortController();
    reading.current = controller;
    try {
      const { shifts: found, quickRead: quick = false } = await extractShiftsFromImage(image, name.trim(), controller.signal);
      setQuickRead(quick);
      if (found.length === 0) {
        setError(`No shifts for “${name.trim()}” in that image. Check the name matches the schedule, or try a clearer photo.`);
        setReadMiss("none");
      }
      else setDrafts(toDrafts(found, jobs));
    } catch (failure) {
      if (failure instanceof HttpError && failure.stopped) return; // closed on purpose
      setError(errorMessage(failure, "Couldn’t read that image. Please try again."));
      setReadMiss("failed");
    } finally {
      if (reading.current === controller) reading.current = null;
      setBusy(null);
      if (!controller.signal.aborted) countAgain();
    }
  };

  const change = (key: number, patch: Partial<Draft>) => setDrafts((rows) => rows?.map((row) => (row.key === key ? { ...row, ...patch, needsReview: false } : row)) ?? null);
  const missingJob = drafts?.some((draft) => !draft.jobId) ?? false;

  const save = async () => {
    if (!drafts) return;
    setBusy("save");
    setError(null);
    try {
      const shifts = drafts.map((draft) => {
        const range = resolveShiftRange(draft.times);
        return { jobId: draft.jobId as string, startTime: range.startAt.toISOString(), endTime: range.endAt.toISOString(), notes: draft.notes };
      });
      // Two jobs at the same time is for the person to decide: nothing is saved until they do
      let answer: "skip" | "keep" | null = null;
      const { created, skipped } = await createShiftsBulk(shifts, saveKey, "ask").catch(async (failure) => {
        const clashes = getBulkClashes(failure);
        if (!clashes) throw failure;
        answer = await askAboutClashes(clashes);
        return answer ? createShiftsBulk(shifts, saveKey, answer) : { created: null, skipped: [] };
      });
      if (!created) return setBusy(null); // Go Back: the rows are still here
      // The email leaves Home's list; if marking it fails it only shows again, nothing is lost
      if (fromEmail) await setEmailImportStatus(fromEmail.importId, "ADDED").catch(() => undefined).finally(emitEmailImportsChanged);
      const left = skipped.length ? `${skipped.length} left out${answer === "skip" ? "" : " — already on your schedule at that time"}` : undefined;
      if (created.length) notify.success(`Added ${created.length} shift${created.length === 1 ? "" : "s"}`, { description: left });
      else notify.info("Nothing new to add", { description: left });
      sheet.current?.dismiss();
    } catch (failure) {
      setError(errorMessage(failure, "Couldn’t save these shifts."));
      setBusy(null);
    }
  };

  return (
    <Sheet
      ref={sheet}
      title={drafts ? "Check the Shifts" : "Scan a Schedule"}
      onClose={onClose}
      isDirty={!!drafts}
      busy={busy === "save"}
      stoppable={
        busy === "read"
          ? {
              title: "Stop reading this schedule?",
              message: "It’s still being read. If you close now, nothing is saved, and it still counts as one of today’s scans.",
              stopLabel: "Stop and Close",
              onStop: () => reading.current?.abort(),
            }
          : undefined
      }
      wide={!!drafts}
      action={
        drafts
          ? { label: drafts.length === 0 ? "No shifts left" : missingJob ? "Choose a job for every shift" : `Add ${drafts.length} Shift${drafts.length === 1 ? "" : "s"}`, onClick: save, busy: busy === "save", disabled: drafts.length === 0 || missingJob }
          : { label: busy === "read" ? "Reading the schedule…" : noneLeft ? "No Scans Left Today" : readMiss === "failed" ? "Try Again" : "Read Shifts", onClick: read, busy: busy === "read", disabled: !image || name.trim().length < 2 || noneLeft }
      }
    >
      {readMiss && error && !drafts ? (
        <div role="alert" className="mb-4 flex items-center gap-3 rounded-xl bg-destructive/10 py-3 pr-4 pl-2">
          <Buddy mood="worried" size={56} />
          <div className="min-w-0">
            <p className="text-sm font-semibold">{readMiss === "none" ? "Couldn’t find your shifts" : "Sorry, that didn’t work"}</p>
            <p className="mt-0.5 text-sm text-pretty text-muted-foreground">{error}</p>
          </div>
        </div>
      ) : (
        <FormError>{error}</FormError>
      )}

      {busy === "read" ? (
        // Buddy thinks while the photo is read: up to a minute with nothing else to look at
        <div role="status" className="flex flex-col items-center px-2 pt-2 pb-4 text-center">
          <Buddy mood="think" size={112} />
          <p className="mt-2 text-base font-semibold">Reading your schedule…</p>
          <p className="mt-1 max-w-sm text-sm text-pretty text-muted-foreground">Finding the dates and times in your photo. This can take up to a minute, and you’ll check each shift before anything is saved.</p>
        </div>
      ) : !drafts ? (
        <>
          <button
            type="button"
            onClick={() => picker.current?.click()}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={drop}
            className={`mb-4 flex w-full flex-col items-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-[background-color,border-color] duration-150 ${
              dragging ? "border-primary bg-primary/10" : "border-border-strong bg-card pointer-fine:hover:border-faint"
            }`}
          >
            <ImageUp aria-hidden className="mb-3 size-8 text-primary" />
            <span className="text-sm font-medium">{image ? image.name : "Choose a photo of your schedule"}</span>
            <span className="mt-1 text-xs text-muted-foreground">{image ? "Click to choose a different one" : "or drop it here — a screenshot works too"}</span>
          </button>
          <input ref={picker} type="file" accept="image/*" className="hidden" onChange={(event) => choose(event.target.files?.[0])} />

          <TextField label="Your name on the schedule" value={name} onChange={(event) => setName(event.target.value)} hint="Only this person’s shifts are read from the image." />

          {usage && (
            <p role="status" className="text-sm text-pretty text-muted-foreground tabular-nums">
              {noneLeft ? (
                <>
                  <span className="font-medium text-foreground">You’ve used all {usage.limit} scans for today.</span> You get {usage.limit} more at midnight. You can still add shifts yourself with New Shift.
                </>
              ) : (
                `${usage.left} of ${usage.limit} scans left today`
              )}
            </p>
          )}
        </>
      ) : (
        <>
          <p className="mb-4 text-sm text-pretty text-muted-foreground">
            <span className="font-semibold text-foreground tabular-nums">
              {drafts.length} shift{drafts.length === 1 ? "" : "s"} · {formatDuration(drafts.reduce((total, draft) => total + resolveShiftRange(draft.times).durationMinutes, 0))}
            </span>{" "}
            read from {fromEmail ? `${fromEmail.sender}’s email` : "the photo"}. Click anything that’s wrong to change it, then add them. Shifts already on your schedule are left out, and you’ll be asked about any that clash with another job.
          </p>

          {quickRead && (
            <p role="status" className="mb-4 rounded-xl bg-warning/10 px-4 py-3 text-sm text-pretty">
              The main reader is busy, so a quicker one read this photo. Check every row, and make sure no shift is missing.
            </p>
          )}

          {jobs?.length === 0 && (
            <div className="mb-4 flex items-center gap-3 surface px-4 py-3.5">
              <p className="flex-1 text-sm text-muted-foreground">Add the job these shifts are for. {fromEmail ? "They" : "Your scan"} stay{fromEmail ? "" : "s"} here.</p>
              <Button variant="secondary" size="sm" onClick={() => openSheet({ kind: "job" })}>
                Add Job
              </Button>
            </div>
          )}

          <ReviewTable drafts={drafts} quickRead={quickRead} jobs={jobs} onChange={change} onRemove={(key) => setDrafts((rows) => rows?.filter((row) => row.key !== key) ?? null)} />
        </>
      )}
    </Sheet>
  );
}
