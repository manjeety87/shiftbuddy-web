"use client";

import { Menu } from "lucide-react";
import Link from "next/link";
import { MAIN_LINKS } from "./layout";

/** The phone's menu. A native popover: Escape and a tap outside close it without any code of ours. */
export function SiteMenu() {
  return (
    <div className="md:hidden">
      <button type="button" popoverTarget="site-menu" aria-label="Menu" className="grid size-11 place-items-center">
        <Menu aria-hidden size={22} />
      </button>
      <nav
        id="site-menu"
        popover="auto"
        aria-label="Menu"
        // The header stays in place between pages, so a chosen link closes the menu itself
        onClick={(event) => event.currentTarget.hidePopover()}
        className="fixed inset-auto top-16 right-5 min-w-48 rounded-[14px] bg-card p-2 text-foreground shadow-pop"
      >
        {MAIN_LINKS.map(({ href, label }) => (
          <Link key={href} href={href} className="flex min-h-11 items-center rounded-lg px-3 text-base font-medium">
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
