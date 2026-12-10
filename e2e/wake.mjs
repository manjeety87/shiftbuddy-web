// The free server waking up: the app says so and waits, instead of showing an error, and a
// request made while it waits is sent once, after the server answers.
//   BASE_URL=http://localhost:3000 node e2e/wake.mjs
import { chromium } from "playwright";
import { hideDevBadge } from "./devBadge.mjs";

const BASE = process.env.BASE_URL ?? "http://localhost:3210";
let failed = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  → ${detail}` : ""}`);
  if (!ok) failed++;
};

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
await hideDevBadge(context);
const page = await context.newPage();

// The server "sleeps" for 6 seconds: health checks fail until then
const wakesAt = Date.now() + 6000;
let healthCalls = 0;
let loginCalls = 0;
let loginBeforeAwake = false;
await page.route("**/api/health", async (route) => {
  healthCalls++;
  if (Date.now() < wakesAt) return route.fulfill({ status: 503, contentType: "text/html", body: "<html>Service starting</html>" });
  return route.continue();
});
await page.route("**/api/auth/login", async (route) => {
  loginCalls++;
  if (Date.now() < wakesAt) loginBeforeAwake = true;
  return route.continue();
});

try {
  await page.goto(`${BASE}/login`);
  const banner = page.getByRole("status").filter({ hasText: "Waking up ShiftBuddy" });
  await banner.waitFor({ timeout: 6000 });
  check("the banner says the server is waking up", true);

  // Logging in while it wakes: held, then sent once
  await page.getByLabel("Email").fill("nobody-wake@test.local");
  await page.getByLabel("Password", { exact: true }).fill("Testing123");
  await page.getByRole("button", { name: "Log In" }).click();
  await banner.waitFor({ state: "detached", timeout: 30000 });
  check("the banner goes once the server answers", true);
  await page.waitForTimeout(2500);
  check("a request made while waiting is sent once, after the server is up", loginCalls === 1 && !loginBeforeAwake, `login calls ${loginCalls}, early ${loginBeforeAwake}`);
  check("health was asked more than once while it woke", healthCalls > 1, `${healthCalls}`);
  const scary = await page.getByText(/can’t reach|isn’t answering/i).count();
  check("no error was shown for the wait", scary === 0);
} catch (error) {
  check("wake flow", false, String(error.message).split("\n")[0]);
}

await browser.close();
console.log(failed ? `\n${failed} FAILED` : "\nALL PASSED");
process.exit(failed ? 1 : 0);
