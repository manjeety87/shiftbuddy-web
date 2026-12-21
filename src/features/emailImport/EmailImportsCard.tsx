"use client";

import { Mail, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { errorMessage } from "@/lib/api";
import { senderName, setEmailImportStatus, type EmailImport } from "@/lib/emailImport";
import { notify } from "@/lib/notify";
import { openSheet } from "@/lib/sheets";

const dayFormat = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
// "2026-12-21" is a calendar day, not an instant: read it at local noon so no zone moves it
const noon = (iso: string) => new Date(`${iso}T12:00:00`);
const dayOnly = new Intl.DateTimeFormat(undefined, { day: "numeric" });
/** "Dec 21–27", or "Dec 28–Jan 3" across a month */
const span = (from: string, to: string) => {
  const [start, end] = [noon(from), noon(to)];
  return `${dayFormat.format(start)}–${(start.getMonth() === end.getMonth() ? dayOnly : dayFormat).format(end)}`;
};

/** "Dec 21–27 · 3 shifts": the week the email covers, or when it came */
const describe = (item: EmailImport) => {
  const when = item.periodStart && item.periodEnd ? span(item.periodStart, item.periodEnd) : `Came ${dayFormat.format(new Date(item.receivedAt))}`;
  const what = item.shifts.length ? `${item.shifts.length} shift${item.shifts.length === 1 ? "" : "s"}` : "Couldn’t read it";
  return `${when} · ${what}`;
};

/**
 * "From your email": schedules forwarded to the person's ShiftBuddy address, one line each.
 * Review opens the scan's check-the-shifts table with them; ✕ waves one away.
 */
export function EmailImportsCard({ items }: { items: EmailImport[] }) {
  const [dismissing, setDismissing] = useState<string | null>(null);

  const dismiss = async (item: EmailImport) => {
    setDismissing(item.id);
    try {
      await setEmailImportStatus(item.id, "DISMISSED");
    } catch (failure) {
      notify.error("Couldn’t remove it", { description: errorMessage(failure) });
    } finally {
      setDismissing(null);
    }
  };

  return (
    <section aria-labelledby="email-imports-title" data-testid="email-imports" className="surface mb-7 overflow-hidden transition-[opacity,translate] duration-200 ease-out starting:translate-y-1 starting:opacity-0 motion-reduce:starting:translate-y-0">
      <div className="flex items-center gap-3 px-4 pt-3.5 pb-2.5">
        <Mail aria-hidden className="size-5 shrink-0 text-primary" />
        <h2 id="email-imports-title" className="text-sm font-semibold">
          From your email
        </h2>
      </div>
      <ul className="divide-y divide-border border-t border-border">
        {items.map((item) => {
          const sender = senderName(item.fromAddress);
          return (
            <li key={item.id} className="flex items-center gap-2 py-2.5 pr-2 pl-4">
              <div className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{sender}</span>
                <span className="block truncate text-xs text-muted-foreground tabular-nums">{describe(item)}</span>
              </div>
              {item.shifts.length > 0 && (
                <Button size="sm" aria-label={`Review ${sender}’s shifts`} onClick={() => openSheet({ kind: "scan", fromEmail: { importId: item.id, sender, shifts: item.shifts } })}>
                  Review
                </Button>
              )}
              <Button variant="quiet" size="sm" aria-label={`Remove ${sender}’s email`} busy={dismissing === item.id} disabled={dismissing !== null} icon={<X aria-hidden className="size-4" />} onClick={() => dismiss(item)} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
