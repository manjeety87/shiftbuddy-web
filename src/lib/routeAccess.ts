// Which page a visitor gets, decided in `proxy.ts` before anything renders. Pure and without
// imports, so e2e/site.mjs can check every case.

const AUTH_PAGES = ["/login", "/register", "/forgot-password"];
/** The website's sections, each with everything under it. "/" is the home page alone. */
const PUBLIC_PAGES = ["/features", "/pricing", "/faq", "/privacy", "/terms", "/contact", "/teams"];

const isUnder = (pages: string[], pathname: string) => pages.some((page) => pathname === page || pathname.startsWith(`${page}/`));

/** Where to send the visitor, or null to let the page open. */
export const redirectFor = ({ pathname, isSignedIn, siteOpen }: { pathname: string; isSignedIn: boolean; siteOpen: boolean }): "/home" | "/login" | null => {
  const isHomePage = pathname === "/";
  if (isHomePage && isSignedIn) return "/home";
  if (isHomePage || isUnder(PUBLIC_PAGES, pathname)) {
    if (siteOpen) return null;
    return isSignedIn ? "/home" : "/login";
  }
  if (isUnder(AUTH_PAGES, pathname)) return isSignedIn ? "/home" : null;
  return isSignedIn ? null : "/login";
};
