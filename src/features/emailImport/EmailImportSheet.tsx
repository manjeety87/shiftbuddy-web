"use client";

import { Check, Copy, ExternalLink, Mail } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { FormError } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { errorMessage } from "@/lib/api";
import { ensureEmailAddress, getEmailImport, GMAIL_FORWARDING_SETTINGS, gmailSearchFor, useEmailImportsChanged, type EmailImportStatus } from "@/lib/emailImport";
import { notify } from "@/lib/notify";
import { useFetch } from "@/lib/useFetch";

/** Dollarama's schedules come from UKG Dimensions; the filter link searches for it */
const DOLLARAMA_SENDER = "Dimensions@dollarama.com";
/** While Gmail's confirmation is on its way, look again this often */
const WAITING_POLL_MS = 6000;

const dayFormat = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span aria-hidden className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary tabular-nums">
        {n}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{title}</p>
        <div className="mt-1 text-sm text-pretty text-muted-foreground">{children}</div>
      </div>
    </li>
  );
}

function OutLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-primary pointer-fine:hover:underline">
      {children}
      <ExternalLink aria-hidden className="size-3.5" />
    </a>
  );
}

/** Where things stand: waiting for Gmail, Gmail's confirmation to press, or on */
function Status({ status }: { status: EmailImportStatus }) {
  if (status.lastEmailAt) {
    return (
      <p role="status" className="flex items-center gap-2 rounded-xl bg-success/10 px-4 py-3 text-sm">
        <Check aria-hidden className="size-4 shrink-0 text-success" />
        On · last email {dayFormat.format(new Date(status.lastEmailAt))}
      </p>
    );
  }
  if (status.confirmation) {
    return (
      <div role="status" className="rounded-xl bg-warning/10 px-4 py-3 text-sm">
        <p className="font-medium">Gmail sent a confirmation. Confirm it to turn forwarding on.</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          {status.confirmation.url && (
            <a href={status.confirmation.url} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground">
              Confirm in Gmail
            </a>
          )}
          {status.confirmation.code && (
            <span className="text-muted-foreground">
              or enter code <span className="font-mono font-semibold text-foreground tabular-nums">{status.confirmation.code}</span> in Gmail’s settings
            </span>
          )}
        </div>
      </div>
    );
  }
  return (
    <p role="status" className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
      Waiting for the first email… When you add the address in Gmail, its confirmation shows up here.
    </p>
  );
}

/**
 * Settings → Shifts from email. The person's private address, and the three steps that
 * make Gmail forward their schedule emails to it. Nothing reads their inbox: only what
 * they forward reaches ShiftBuddy, and it waits on Home to be checked.
 */
export function EmailImportSheet({ onClose }: { onClose: () => void }) {
  const { data, error, retry, refetch } = useFetch(getEmailImport);
  useEmailImportsChanged(refetch);
  const [status, setStatus] = useState<EmailImportStatus | null>(null);
  const shown = status ?? data;
  const [busy, setBusy] = useState<"make" | "rotate" | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Gmail's confirmation arrives a few seconds after the address is added there
  const waiting = !!shown?.address && !shown.confirmation && !shown.lastEmailAt;
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setInterval(() => void refetch().then(() => setStatus(null)), WAITING_POLL_MS);
    return () => window.clearInterval(timer);
  }, [waiting, refetch]);

  const make = async (rotate: boolean) => {
    setBusy(rotate ? "rotate" : "make");
    setFailure(null);
    try {
      setStatus(await ensureEmailAddress(rotate));
      if (rotate) notify.success("New address ready", { description: "The old one no longer works. Update it in Gmail." });
    } catch (problem) {
      setFailure(errorMessage(problem, "Couldn’t make your address. Please try again."));
    } finally {
      setBusy(null);
    }
  };

  const copy = async () => {
    if (!shown?.address) return;
    try {
      await navigator.clipboard.writeText(shown.address);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      notify.error("Couldn’t copy", { description: "Select the address and copy it yourself." });
    }
  };

  return (
    <Sheet title="Shifts from Email" onClose={onClose}>
      {error && !shown ? (
        <div className="space-y-3">
          <FormError>{error}</FormError>
          <Button variant="secondary" onClick={retry}>
            Try Again
          </Button>
        </div>
      ) : !shown ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : !shown.enabled ? (
        <p className="text-sm text-pretty text-muted-foreground">Shifts from email isn’t switched on yet. Scan a screenshot of the email for now.</p>
      ) : !shown.address ? (
        <div className="space-y-4">
          <p className="text-sm text-pretty text-muted-foreground">
            Get a private address, and have Gmail forward your work’s schedule emails to it. The shifts show up on Home for you to check and add. ShiftBuddy never sees the rest of your inbox.
          </p>
          <FormError>{failure}</FormError>
          <Button icon={<Mail aria-hidden className="size-4" />} busy={busy === "make"} onClick={() => make(false)}>
            Get My Address
          </Button>
        </div>
      ) : (
        <div className="space-y-5">
          <div>
            <p className="mb-1.5 text-xs font-medium text-muted-foreground">Your private address</p>
            <div className="flex items-center gap-2">
              <code data-testid="email-import-address" className="min-w-0 flex-1 truncate rounded-lg bg-muted px-3 py-2 font-mono text-sm select-all">
                {shown.address}
              </code>
              <Button variant="secondary" aria-label="Copy address" icon={copied ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />} onClick={copy}>
                <span className="max-sm:hidden">{copied ? "Copied" : "Copy"}</span>
              </Button>
            </div>
            <p className="mt-1.5 text-xs text-pretty text-muted-foreground">Anyone with it can send you shifts to check, so keep it to yourself.</p>
          </div>

          <ol className="space-y-4">
            <Step n={1} title="Add it in Gmail">
              Open <OutLink href={GMAIL_FORWARDING_SETTINGS}>Forwarding settings</OutLink>, choose “Add a forwarding address” and paste it. Gmail sends a confirmation, which appears below.
            </Step>
            <Step n={2} title="Forward only the schedule emails">
              Open <OutLink href={gmailSearchFor(DOLLARAMA_SENDER)}>your Dollarama emails</OutLink>, click the filter icon in the search bar, then “Create filter” → “Forward it to” this address. Another job? Search for its sender instead.
            </Step>
            <Step n={3} title="Check them on Home">
              Each new schedule shows on Home under “From your email”. Nothing is added until you press Add.
            </Step>
          </ol>

          <Status status={shown} />

          <p className="text-xs text-pretty text-muted-foreground">
            No filter? Forward any schedule email to the address by hand. That works without the confirmation.
          </p>
          <FormError>{failure}</FormError>
          <Button variant="ghost" size="sm" busy={busy === "rotate"} onClick={() => make(true)}>
            Get a New Address
          </Button>
        </div>
      )}
    </Sheet>
  );
}
