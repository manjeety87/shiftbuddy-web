import { getAccessToken } from "./storage";

// Tells ShiftBuddy's server what broke in the browser (POST /api/errors), so it's kept,
// grouped and triaged — Mann hears about real bugs. Fire-and-forget: reporting never gets
// in the way, and the same thing on the same page is sent once a minute at most.

const RELEASE = process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA?.slice(0, 7);
const recent = new Map<string, number>();
const MIN_GAP_MS = 60000;

// Errors that aren't ours: browser extensions, cross-origin scripts ("Script error."), ResizeObserver chatter, and
// Google's sign-in script (it throws from its own code when its button's page is left mid-draw; nothing to fix here)
const IGNORED = [/^Script error\.?$/, /ResizeObserver loop/, /chrome-extension:|moz-extension:|safari-extension:/, /accounts\.google\.com\/gsi\/|\/_\/gsi\/_\/js\//];

export const reportError = ({ kind = "crash", error, message, page }: { kind?: "crash" | "notFound"; error?: unknown; message?: string; page?: string }) => {
  if (typeof window === "undefined") return;
  const failure = error instanceof Error ? error : null;
  const text = (message ?? failure?.message ?? String(error ?? "Unknown error")).slice(0, 1000);
  const stack = failure?.stack?.slice(0, 3000);
  if (IGNORED.some((pattern) => pattern.test(text) || (stack && pattern.test(stack)))) return;

  const where = page ?? window.location.pathname;
  const key = `${kind}|${where}|${text}`;
  if (Date.now() - (recent.get(key) ?? 0) < MIN_GAP_MS) return;
  recent.set(key, Date.now());

  const token = getAccessToken();
  void fetch("/api/errors", {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
    body: JSON.stringify({ kind, name: failure?.name, message: text || "Unknown error", stack, page: where.slice(0, 300), release: RELEASE }),
  }).catch(() => undefined);
};
