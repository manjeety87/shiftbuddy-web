import Link from "next/link";
import { BuddyMark } from "@/components/BuddyMark";

/** `compact` drops the name where a narrow phone has no room for it. */
export function SiteLogo({ label, compact = false }: { label: string; compact?: boolean }) {
  return (
    <Link href="/" aria-label={label} className="inline-flex min-h-11 items-center gap-2.5 font-semibold">
      <BuddyMark size={32} />
      <span className={compact ? "max-[400px]:hidden" : ""}>ShiftBuddy</span>
    </Link>
  );
}
