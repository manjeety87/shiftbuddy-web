// Errors: the browser reports crashes and broken links; the admin Errors page lists them and
// can resolve one; anyone else gets the 404 page there.
//   BASE_URL=http://localhost:3000 node e2e/errors.mjs   (the local API needs ADMIN_EMAILS=e2e-admin@test.local)
import { chromium } from "playwright";
import { hideDevBadge } from "./devBadge.mjs";

const BASE = process.env.BASE_URL ?? "http://localhost:3210";
const ADMIN = "e2e-admin@test.local";
const PASSWORD = "Testing123";
let failed = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok || !detail ? "" : `  → ${detail}`}`);
  if (!ok) failed++;
};
const step = async (name, work) => {
  try {
    await work();
    check(name, true);
  } catch (error) {
    check(name, false, String(error.message).split("\n").slice(0, 3).join(" "));
  }
};

const browser = await chromium.launch();

/** A browser signed in as `email` (registered on first use). */
const signedIn = async (email, name) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  await hideDevBadge(context);
  const call = (path, data) => context.request.post(`${BASE}/api${path}`, { data, headers: { "X-Auth-Transport": "cookie" } });
  let response = await call("/auth/login", { email, password: PASSWORD });
  if (!response.ok()) response = await call("/auth/register", { name, email, password: PASSWORD });
  if (!response.ok()) throw new Error(`sign-in for ${email}: ${response.status()}`);
  const { accessToken } = (await response.json()).data;
  await context.addCookies([{ name: "sb_signed_in", value: "1", url: BASE }]);
  return { context, page: await context.newPage(), token: accessToken };
};

const admin = await signedIn(ADMIN, "E2E Admin");
const { page } = admin;
const marker = `e2e uncaught boom ${Date.now()}`;

await step("an unknown page shows the 404 page and reports the address", async () => {
  const report = page.waitForRequest((request) => request.url().endsWith("/api/errors") && request.postDataJSON()?.kind === "notFound");
  await page.goto(`${BASE}/no-such-page-e2e`);
  await page.getByRole("heading", { name: "This page doesn’t exist" }).waitFor();
  const body = (await report).postDataJSON();
  if (body.page !== "/no-such-page-e2e") throw new Error(`reported ${body.page}`);
  // Let the page's session refresh land: leaving mid-refresh would present a rotated token next time
  await page.waitForLoadState("networkidle");
});

await step("an error nothing caught is reported", async () => {
  await page.goto(`${BASE}/home`);
  await page.getByRole("heading", { level: 1 }).first().waitFor();
  const report = page.waitForRequest((request) => request.url().endsWith("/api/errors") && request.postDataJSON()?.message === marker);
  await page.evaluate((text) => setTimeout(() => { throw new Error(text); }), marker);
  const body = (await report).postDataJSON();
  if (body.kind !== "crash" || !body.stack) throw new Error(JSON.stringify(body).slice(0, 200));
});

await step("the Errors page lists it; Resolved marks it resolved", async () => {
  await page.waitForTimeout(1500); // the server records it in the background
  await page.goto(`${BASE}/admin/errors`);
  await page.getByRole("heading", { name: "Errors" }).waitFor();
  await page.getByRole("radio", { name: "All" }).check({ force: true });
  // Numbers are folded out of the grouping: every run's boom is one kind (newest first in the list)
  await page.getByRole("link", { name: /e2e uncaught boom/ }).first().click();
  await page.getByText(/e2e uncaught boom/).first().waitFor();
  await page.getByRole("button", { name: "Resolved" }).click();
  await page.getByText("Resolved", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Open again" }).waitFor();
});

await step("someone who isn't an admin gets the 404 page there", async () => {
  const other = await signedIn(`web-err-${Date.now()}@test.local`, "Not Admin");
  await other.page.goto(`${BASE}/admin/errors`);
  await other.page.getByRole("heading", { name: "This page doesn’t exist" }).waitFor();
  const api = await other.context.request.get(`${BASE}/api/admin/errors`, { headers: { Authorization: `Bearer ${other.token}` } });
  if (api.status() !== 404) throw new Error(`API answered ${api.status()}`);
  await other.context.request.post(`${BASE}/api/account/deletion`, { headers: { Authorization: `Bearer ${other.token}` }, data: { password: PASSWORD } });
  await other.context.close();
});

await browser.close();
console.log(failed ? `\n${failed} FAILED` : "\nALL PASSED");
process.exit(failed ? 1 : 0);
