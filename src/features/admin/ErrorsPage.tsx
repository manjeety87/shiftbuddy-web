"use client";

import Link from "next/link";
import { notFound } from "next/navigation";
import { useState } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { LoadError, SkeletonRows } from "@/components/ui/States";
import { errorMessage } from "@/lib/api";
import { getErrors, type ErrorFilter } from "@/lib/adminErrors";
import { canDo, useAccess } from "@/lib/access";
import { useFetch } from "@/lib/useFetch";
import { ago, VerdictBadge } from "./errorBits";

const FILTERS = [
  { value: "open", label: "Open" },
  { value: "bugs", label: "Bugs" },
  { value: "noise", label: "Noise" },
  { value: "all", label: "All" },
] as const;

const EMPTY: Record<ErrorFilter, string> = {
  open: "Nothing open. Every error so far is resolved, muted or noise.",
  bugs: "No bugs found yet.",
  noise: "No noise recorded.",
  all: "No errors recorded yet.",
};

/** Admins only (anyone else gets the 404 page): every kind of error the server kept, newest first. */
export function ErrorsPage() {
  const access = useAccess();
  if (access.loaded && !canDo(access, "errors:read")) notFound();
  const [filter, setFilter] = useState<ErrorFilter>("open");
  const { data, error, retry } = useFetch(() => getErrors(filter), [filter]);
  if (!access.loaded) return <SkeletonRows rows={4} className="h-16" />;

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Errors" description="What broke, how often, and what the triage agent made of it. Real bugs are emailed to the owner, at most 5 a day." back={{ label: "Admin", href: "/admin" }} />
      <SegmentedControl label="Show" options={FILTERS} value={filter} onChange={setFilter} className="mb-4" />
      {error ? (
        <LoadError message={errorMessage(error, "Couldn’t load the errors.")} onRetry={retry} />
      ) : !data ? (
        <SkeletonRows rows={4} className="h-16" />
      ) : data.length === 0 ? (
        <p className="surface px-4 py-8 text-center text-sm text-muted-foreground">{EMPTY[filter]}</p>
      ) : (
        <ul className="surface divide-y divide-border overflow-hidden">
          {data.map((group) => (
            <li key={group.id}>
              <Link href={`/admin/errors/${group.id}`} className="flex flex-col gap-1 px-4 py-3 row-hover sm:flex-row sm:items-center sm:gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <VerdictBadge group={group} />
                    <span className="truncate text-sm font-semibold">{group.triage?.summary ?? `${group.name}: ${group.message}`}</span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {group.source === "web" ? "Web" : "API"} · {group.where}
                  </p>
                </div>
                <div className="flex shrink-0 gap-4 text-xs text-muted-foreground tabular-nums sm:flex-col sm:items-end sm:gap-0.5">
                  <span>
                    {group.count} time{group.count === 1 ? "" : "s"}
                  </span>
                  <span>{ago(group.lastSeen)}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
