"use client";

import { notFound } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { LoadError, SkeletonRows } from "@/components/ui/States";
import { errorMessage } from "@/lib/api";
import { getErrorGroup, setErrorStatus, triageAgain, type ErrorGroupDetail, type ErrorStatus } from "@/lib/adminErrors";
import { notify } from "@/lib/notify";
import { canDo, useAccess } from "@/lib/access";
import { useFetch } from "@/lib/useFetch";
import { ago, VerdictBadge } from "./errorBits";

/** One kind of error: the agent's reading, what to change, and its last occurrences. */
export function ErrorDetail({ id }: { id: string }) {
  const access = useAccess();
  if (access.loaded && !canDo(access, "errors:read")) notFound();
  const { data, error, retry, refetch } = useFetch(() => getErrorGroup(id), [id]);
  const [busy, setBusy] = useState<string | null>(null);

  const act = async (label: string, run: () => Promise<ErrorGroupDetail>) => {
    setBusy(label);
    try {
      await run();
      refetch();
    } catch (failure) {
      notify.error(errorMessage(failure, "Couldn’t change it. Try again."));
    } finally {
      setBusy(null);
    }
  };
  const status = (next: ErrorStatus) => act(next, () => setErrorStatus(id, next));

  if (!access.loaded) return <SkeletonRows rows={3} className="h-24" />;
  if (error) return <LoadError message={errorMessage(error, "Couldn’t load this error.")} onRetry={retry} />;
  if (!data) return <SkeletonRows rows={3} className="h-24" />;

  const triage = data.triage;
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title={triage?.summary ?? data.name} description={`${data.source === "web" ? "Web" : "API"} · ${data.where}`} back={{ label: "Errors", href: "/admin/errors" }} />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <VerdictBadge group={data} />
        <span className="text-sm text-muted-foreground tabular-nums">
          {data.count} time{data.count === 1 ? "" : "s"} · first {ago(data.firstSeen)} · last {ago(data.lastSeen)}
          {data.emailedAt ? " · emailed" : ""}
        </span>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {data.status !== "resolved" && (
          <Button size="sm" busy={busy === "resolved"} onClick={() => void status("resolved")}>
            Resolved
          </Button>
        )}
        {data.status !== "muted" && (
          <Button size="sm" variant="secondary" busy={busy === "muted"} onClick={() => void status("muted")}>
            Mute
          </Button>
        )}
        {data.status !== "open" && (
          <Button size="sm" variant="secondary" busy={busy === "open"} onClick={() => void status("open")}>
            Open again
          </Button>
        )}
        <Button size="sm" variant="quiet" busy={busy === "triage"} onClick={() => void act("triage", () => triageAgain(id))}>
          Triage again
        </Button>
      </div>

      <section className="surface mb-4 p-4">
        <h2 className="mb-1 text-xs font-semibold text-muted-foreground">The error</h2>
        <p className="font-mono text-sm break-words">
          {data.name}: {data.message}
        </p>
        {data.topFrame && <p className="mt-1 font-mono text-xs text-muted-foreground">{data.topFrame}</p>}
      </section>

      {triage ? (
        <section className="surface mb-4 p-4">
          <h2 className="mb-2 text-xs font-semibold text-muted-foreground">{triage.by === "rules" ? "Sorted by the rules" : `The triage agent’s reading (${triage.confidence} confidence)`}</h2>
          {triage.cause && (
            <p className="mb-3 text-sm text-pretty">
              <span className="font-semibold">What goes wrong: </span>
              {triage.cause}
            </p>
          )}
          {triage.fix && (
            <p className="text-sm text-pretty">
              <span className="font-semibold">Suggested fix: </span>
              {triage.fix}
            </p>
          )}
          {!triage.cause && !triage.fix && <p className="text-sm text-muted-foreground">{triage.summary}</p>}
        </section>
      ) : (
        <p className="surface mb-4 p-4 text-sm text-muted-foreground">Not looked at yet — the agent picks it up within a few minutes while the server is awake.</p>
      )}

      <h2 className="mb-2 text-sm font-semibold">Last {data.samples.length === 1 ? "occurrence" : `${data.samples.length} occurrences`}</h2>
      <ul className="flex flex-col gap-2">
        {data.samples.map((sample) => (
          <li key={sample.id} className="surface p-3">
            <p className="mb-1.5 flex flex-wrap gap-x-3 text-xs text-muted-foreground tabular-nums">
              <span>{new Date(sample.at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
              {sample.release && <span>release {sample.release}</span>}
              {sample.statusCode && <span>{sample.statusCode}</span>}
              {sample.userId && <span>user {sample.userId.slice(0, 8)}</span>}
              {sample.userAgent && <span className="truncate">{sample.userAgent}</span>}
            </p>
            {sample.stack && <pre className="max-h-56 overflow-auto rounded-lg bg-muted/50 p-2.5 font-mono text-xs leading-relaxed">{sample.stack}</pre>}
          </li>
        ))}
      </ul>
    </div>
  );
}
