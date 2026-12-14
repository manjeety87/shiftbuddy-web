"use client";

import { notFound } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { PageHeader } from "@/components/ui/PageHeader";
import { LoadError, SkeletonRows } from "@/components/ui/States";
import { canDo, useAccess } from "@/lib/access";
import { addAdmin, getPeople, removeAdmin, type AuditEntry } from "@/lib/adminPeople";
import { errorMessage } from "@/lib/api";
import { showAlert } from "@/lib/dialog";
import { notify } from "@/lib/notify";
import { useUser } from "@/lib/session";
import { useFetch } from "@/lib/useFetch";
import { ago } from "./errorBits";

const SECTION = "mb-2 text-sm font-semibold";

/** One line of history in plain words. */
const describe = (entry: AuditEntry) => {
  const who = entry.actorEmail ?? "Someone";
  if (entry.action === "grant") return `${who} made ${entry.targetEmail} an admin`;
  if (entry.action === "revoke") return `${who} removed ${entry.targetEmail} as admin`;
  return `${who} was refused at ${entry.detail ?? "an admin page"}`;
};

/**
 * Owners only. Owners come from the server's settings (OWNER_EMAILS) and can't be changed
 * here; admins are added from existing, verified accounts, after the owner's password.
 */
export function PeoplePage() {
  const user = useUser();
  const access = useAccess();
  const { data, error, retry, refetch } = useFetch(getPeople, []);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!access.loaded) return <SkeletonRows rows={3} className="h-16" />;
  if (!canDo(access, "admins:manage")) notFound();

  const add = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setBusy(true);
    try {
      await addAdmin(email, user.hasPassword ? password : undefined);
      notify.success(`${email.trim()} is an admin now`);
      setEmail("");
      setPassword("");
      void refetch();
    } catch (failure) {
      setFormError(errorMessage(failure, "Couldn’t add them. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const remove = (userId: string, who: string) =>
    showAlert(`Remove ${who} as admin?`, "They keep their ShiftBuddy account, but can’t open the admin pages any more.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          try {
            await removeAdmin(userId);
            notify.success(`${who} isn’t an admin any more`);
            void refetch();
          } catch (failure) {
            notify.error(errorMessage(failure, "Couldn’t remove them. Try again."));
          }
        },
      },
    ]);

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Admins" description="Who can open the admin pages. Admins see and manage errors; only owners choose admins." back={{ label: "Admin", href: "/admin" }} />
      {error ? (
        <LoadError message={errorMessage(error, "Couldn’t load the admins.")} onRetry={retry} />
      ) : !data ? (
        <SkeletonRows rows={3} className="h-14" />
      ) : (
        <>
          <h2 className={SECTION}>Owners</h2>
          <ul className="surface mb-6 divide-y divide-border overflow-hidden">
            {data.owners.map((owner) => (
              <li key={owner.email} className="flex items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{owner.name ?? owner.email}</span>
                  <span className="block truncate text-xs text-muted-foreground">{owner.active ? owner.email : `${owner.email} · no verified account yet`}</span>
                </span>
                <span className="shrink-0 rounded-md bg-primary/10 px-1.5 py-0.5 text-xs font-semibold text-primary">Owner</span>
              </li>
            ))}
          </ul>
          <p className="-mt-4 mb-6 text-xs text-muted-foreground">Owners are set on the server (OWNER_EMAILS), so nobody can remove them from here.</p>

          <h2 className={SECTION}>Admins</h2>
          {data.admins.length === 0 ? (
            <p className="surface mb-6 px-4 py-6 text-center text-sm text-muted-foreground">No admins yet. Add one below.</p>
          ) : (
            <ul className="surface mb-6 divide-y divide-border overflow-hidden">
              {data.admins.map((admin) => (
                <li key={admin.userId} className="flex items-center gap-3 px-4 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{admin.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {admin.email} · added {ago(admin.since)}
                      {admin.addedBy ? ` by ${admin.addedBy}` : ""}
                    </span>
                  </span>
                  <Button size="sm" variant="quiet" onClick={() => remove(admin.userId, admin.name)}>
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          )}

          <h2 className={SECTION}>Add an admin</h2>
          <form onSubmit={add} className="surface mb-6 flex flex-col gap-3 p-4">
            <p className="text-xs text-muted-foreground">They need a ShiftBuddy account with a confirmed email. They’ll see and manage errors, but can’t add admins.</p>
            <TextField label="Their email" type="email" autoComplete="off" required value={email} onChange={(event) => setEmail(event.target.value)} />
            {user.hasPassword ? (
              <TextField label="Your password" type="password" autoComplete="current-password" required hint="To make sure it’s you." value={password} onChange={(event) => setPassword(event.target.value)} />
            ) : (
              <p className="text-xs text-muted-foreground">You sign in with Google or Apple, so instead of a password: if you signed in more than 10 minutes ago, sign out and in again first.</p>
            )}
            {formError && (
              <p role="alert" className="text-sm text-destructive-ink">
                {formError}
              </p>
            )}
            <div>
              <Button type="submit" size="sm" busy={busy}>
                Make admin
              </Button>
            </div>
          </form>

          <h2 className={SECTION}>History</h2>
          {data.history.length === 0 ? (
            <p className="surface px-4 py-6 text-center text-sm text-muted-foreground">Nothing yet. Every grant, removal and refused attempt will show here.</p>
          ) : (
            <ul className="surface divide-y divide-border overflow-hidden">
              {data.history.map((entry) => (
                <li key={entry.id} className="flex items-start gap-3 px-4 py-2.5 text-sm">
                  <span className={`mt-1.5 size-1.5 shrink-0 rounded-full ${entry.action === "denied" ? "bg-warning" : entry.action === "revoke" ? "bg-muted-foreground" : "bg-primary"}`} />
                  <span className="min-w-0 flex-1 text-pretty">{describe(entry)}</span>
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{ago(entry.at)}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
