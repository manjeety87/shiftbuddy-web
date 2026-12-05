import { connection } from "next/server";

// Development only: can this site reach the ShiftBuddy API, and is the API healthy?
// The answer names the fix, for whoever is setting the project up — the
// `SetupCheck` toast shows it, and the `npm run dev` terminal prints it.
// A route of this site, so it's served before next.config's `/api/*` rewrite.

interface Problem {
  title: string;
  fix: string;
}

const API_URL = process.env.API_URL ?? "http://localhost:5000";
const TIMEOUT_MS = 4000;
const PORTS_FIX = "the API's PORT in shiftbuddy-api/.env and API_URL in shiftbuddy-web/.env must use the same port (restart both after changing either)";

const portOf = (url: string) => {
  try {
    return new URL(url).port || "80";
  } catch {
    return "?";
  }
};

const diagnose = async (): Promise<Problem[]> => {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/health`, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (error) {
    const code = ((error as { cause?: { code?: string } }).cause?.code ?? (error as Error).name) || "";
    if (code === "ECONNREFUSED") {
      return [{ title: `The ShiftBuddy API isn't running at ${API_URL}.`, fix: `Start it in another terminal: cd shiftbuddy-api && npm run dev. If it is running, ${PORTS_FIX}.` }];
    }
    if (code === "ENOTFOUND" || code === "ERR_INVALID_URL" || code === "TypeError") {
      return [{ title: `API_URL (${API_URL}) isn't a reachable address.`, fix: "Set API_URL=http://localhost:5001 (the API's port) in shiftbuddy-web/.env and restart npm run dev." }];
    }
    if (code === "TimeoutError") {
      return [{ title: `The API at ${API_URL} didn't answer within ${TIMEOUT_MS / 1000} seconds.`, fix: "Look at the API's terminal for an error, then restart it (npm run dev in shiftbuddy-api)." }];
    }
    return [{ title: `Couldn't reach the API at ${API_URL} (${code}).`, fix: `Check the API's terminal for errors. ${PORTS_FIX[0].toUpperCase()}${PORTS_FIX.slice(1)}.` }];
  }

  const body = await response.json().catch(() => null);
  if (body?.message !== "ShiftBuddy API is running") {
    const port = portOf(API_URL);
    if (/airtunes/i.test(response.headers.get("server") ?? "")) {
      return [
        {
          title: `macOS AirPlay Receiver is answering on port ${port}, not the ShiftBuddy API — that's why log in fails.`,
          fix: `Turn off System Settings → General → AirDrop & Handoff → AirPlay Receiver, or set PORT=5001 in shiftbuddy-api/.env and API_URL=http://localhost:5001 in shiftbuddy-web/.env, then restart both.`,
        },
      ];
    }
    return [{ title: `Something other than the ShiftBuddy API answers at ${API_URL}.`, fix: `Find it with lsof -iTCP:${port} -sTCP:LISTEN, or ${PORTS_FIX}.` }];
  }
  // The API's own checks (database, Prisma client), which it reports outside production
  return body.setup?.problems ?? [];
};

// The terminal hears about a problem once, not on every check
let lastLogged = "";

export async function GET() {
  if (process.env.NODE_ENV !== "development") return new Response(null, { status: 404 });
  await connection();

  const problems = await diagnose();
  const signature = JSON.stringify(problems);
  if (signature !== lastLogged) {
    lastLogged = signature;
    if (problems.length) problems.forEach(({ title, fix }) => console.error(`\n❌ Setup: ${title}\n   Fix: ${fix}\n`));
    else console.log("✅ Setup: the ShiftBuddy API is reachable and healthy");
  }
  return Response.json({ ok: problems.length === 0, apiUrl: API_URL, problems });
}
