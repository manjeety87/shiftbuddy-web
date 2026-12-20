import Link from "next/link";
import { WRAP, MAIN_LINKS } from "./layout";
import { SiteLogo } from "./SiteLogo";
import { SiteMenu } from "./SiteMenu";

const LINK = "inline-flex min-h-11 items-center px-3 text-base font-medium whitespace-nowrap";

// Log in and Get started show for everyone: the proxy sends a signed-in visitor on to the app.
// They aren't prefetched, since the app is a separate page load.
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-10 border-b border-border bg-background">
      <div className={`${WRAP} flex min-h-17 items-center gap-0.5 md:gap-2`}>
        <div className="mr-auto">
          <SiteLogo label="ShiftBuddy home" compact />
        </div>
        <nav aria-label="Main" className="hidden md:flex">
          {MAIN_LINKS.map(({ href, label }) => (
            <Link key={href} href={href} className={LINK}>
              {label}
            </Link>
          ))}
        </nav>
        <Link href="/login" prefetch={false} className={LINK}>
          Log in
        </Link>
        <Link
          href="/register"
          prefetch={false}
          className="inline-flex min-h-11 items-center rounded-[10px] bg-primary px-4 text-base font-semibold whitespace-nowrap text-primary-foreground transition-colors duration-150 pointer-fine:hover:bg-primary-hover"
        >
          Get started
        </Link>
        <SiteMenu />
      </div>
    </header>
  );
}
