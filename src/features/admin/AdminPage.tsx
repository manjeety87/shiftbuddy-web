"use client";

import { Bug, ChevronRight, ShieldCheck, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { SkeletonRows } from "@/components/ui/States";
import { canDo, useAccess, type Permission } from "@/lib/access";

const PLACES: { href: string; label: string; detail: string; icon: LucideIcon; needs: Permission }[] = [
  { href: "/admin/errors", label: "Errors", detail: "What broke, and what the triage agent made of it", icon: Bug, needs: "errors:read" },
  { href: "/admin/people", label: "Admins", detail: "Who can open these pages, and the history of changes", icon: ShieldCheck, needs: "admins:manage" },
];

/** The admin pages this person may open. Anyone without any gets the 404 page. */
export function AdminPage() {
  const access = useAccess();
  if (!access.loaded) return <SkeletonRows rows={2} className="h-16" />;
  const places = PLACES.filter((place) => canDo(access, place.needs));
  if (places.length === 0) notFound();

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Admin" description={access.roles.includes("owner") ? "You’re an owner: you choose who else is an admin." : "You’re an admin."} />
      <nav aria-label="Admin" className="surface divide-y divide-border overflow-hidden">
        {places.map(({ href, label, detail, icon: Icon }) => (
          <Link key={href} href={href} className="flex items-center gap-3 px-4 py-3.5 row-hover">
            <Icon aria-hidden className="size-4.5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{label}</span>
              <span className="block truncate text-xs text-muted-foreground">{detail}</span>
            </span>
            <ChevronRight aria-hidden className="size-4 text-muted-foreground" />
          </Link>
        ))}
      </nav>
    </div>
  );
}
