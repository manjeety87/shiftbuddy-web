import type { ErrorGroupSummary } from "@/lib/adminErrors";

// What the Errors list and detail share: the verdict as a word and a colour, and "when".

const VERDICT: Record<string, { label: string; className: string }> = {
  bug: { label: "Bug", className: "bg-destructive/12 text-destructive-ink" },
  watch: { label: "Watch", className: "bg-warning/14 text-warning-ink" },
  noise: { label: "Noise", className: "bg-muted text-muted-foreground" },
  pending: { label: "Not looked at", className: "bg-primary/10 text-primary" },
};

export function VerdictBadge({ group }: { group: Pick<ErrorGroupSummary, "verdict" | "status" | "regression"> }) {
  const verdict = VERDICT[group.verdict ?? "pending"];
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5">
      <span className={`rounded-md px-1.5 py-0.5 text-xs font-semibold ${verdict.className}`}>{verdict.label}</span>
      {group.regression && <span className="rounded-md bg-destructive/12 px-1.5 py-0.5 text-xs font-semibold text-destructive-ink">Back again</span>}
      {group.status !== "open" && <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground">{group.status === "resolved" ? "Resolved" : "Muted"}</span>}
    </span>
  );
}

/** "3 min ago", "5 h ago", "Dec 4" */
export const ago = (iso: string) => {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 24 * 60) return `${Math.round(minutes / 60)} h ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
};
