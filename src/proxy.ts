import { NextResponse, type NextRequest } from "next/server";
import { redirectFor } from "@/lib/routeAccess";
import { SIGNED_IN_COOKIE } from "@/lib/sessionMarker";
import { siteState } from "@/lib/site";

// Runs before a page renders. A visitor who isn't signed in never gets the app's
// pages (they go to /login), and a signed-in one never sees the login pages again.
//
// This is the first of three checks, and the least trusted one — it reads a hint
// cookie, so it only decides which page to show:
//   1. here: redirect before anything renders;
//   2. `AppShell`: the real session (a token refresh) must succeed, or it sends you out;
//   3. the backend: every data route verifies the access token and scopes by user.
//
// The public website (`lib/site.ts`) is open to everyone once MARKETING_OPEN is on.
export function proxy(request: NextRequest) {
  const to = redirectFor({
    pathname: request.nextUrl.pathname,
    isSignedIn: request.cookies.has(SIGNED_IN_COOKIE),
    siteOpen: siteState(process.env).open,
  });
  return to ? NextResponse.redirect(new URL(to, request.url)) : NextResponse.next();
}

export const config = {
  // Pages only: not the API (the backend guards itself), Next's own files, or anything with a file extension
  matcher: ["/((?!api|_next/static|_next/image|.*\\..*).*)"],
};
