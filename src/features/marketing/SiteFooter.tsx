import Link from "next/link";
import { MAIN_LINKS, WRAP } from "./layout";
import { SiteLogo } from "./SiteLogo";

const LINKS = [...MAIN_LINKS, { href: "/privacy", label: "Privacy" }, { href: "/terms", label: "Terms" }, { href: "/contact", label: "Contact" }];

export function SiteFooter() {
  return (
    <footer className="border-t border-border text-base">
      <div className="border-b border-border">
        <div className={`${WRAP} flex flex-wrap items-center gap-x-4 py-5`}>
          <span>Managing a team?</span>
          <Link href="/teams" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
            A version for teams is planned
          </Link>
        </div>
      </div>
      <div className={`${WRAP} flex flex-wrap items-center gap-x-10 gap-y-3 pt-10 pb-14`}>
        <SiteLogo label="ShiftBuddy home, footer" />
        <nav aria-label="Footer" className="flex flex-wrap gap-x-5">
          {LINKS.map(({ href, label }) => (
            <Link key={href} href={href} className="inline-flex min-h-11 items-center">
              {label}
            </Link>
          ))}
        </nav>
        <p className="basis-full text-muted-foreground">Mobile app coming. For now, ShiftBuddy works in your browser.</p>
      </div>
    </footer>
  );
}
