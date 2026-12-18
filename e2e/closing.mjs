// Panels can't be closed by accident while work is on its way.
//   node e2e/closing.mjs        (expects the site on http://localhost:3210)
// 1. Saving: Close and Cancel are off and Esc does nothing until the save answers;
//    then the panel closes by itself and the job is there.
// 2. Scan reading a photo: Close asks "Stop reading this schedule?"; Keep Waiting keeps
//    reading, Stop and Close stops the request (not just hides it).
// 3. Leaving the page (closing the tab) while a save is on its way asks first.
// 4. A server error on the session check never signs anyone out: Try Again brings them back.
// One @test.local account, deleted after. SHOTS=<folder> saves pictures.
import { chromium } from "playwright";
import { hideDevBadge } from "./devBadge.mjs";

const BASE = process.env.BASE_URL ?? "http://localhost:3210";
const SHOTS = process.env.SHOTS;
const email = `web-close-${Date.now()}@test.local`;

let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${!ok && detail ? `  → ${detail}` : ""}`);
};

const browser = await chromium.launch();
const desk = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await hideDevBadge(desk);
const page = await desk.newPage();
page.setDefaultTimeout(15000);
const errors = [];
page.on("pageerror", (error) => /accounts\.google\.com\/gsi\/|\/_\/gsi\/_\/js\//.test(error.stack ?? "") || errors.push(error.message));

let token;
const api = async (method, path, data) => {
  const response = await desk.request[method](`${BASE}/api${path}`, { data, headers: { "X-Auth-Transport": "cookie", ...(token && { Authorization: `Bearer ${token}` }) } });
  const body = await response.json();
  if (!response.ok()) throw new Error(`${method} ${path} → ${response.status()} ${body?.message}`);
  return body.data;
};
const sheet = () => page.locator("dialog[open]:not([role=alertdialog])").last();
const question = () => page.locator("dialog[role=alertdialog][open]");
const shot = async (name) => SHOTS && (await page.screenshot({ path: `${SHOTS}/${name}.png` }));
/** Holds the next matching request until `release()`; then lets it through to the server. */
const hold = async (pattern) => {
  let release;
  const released = new Promise((resolve) => (release = resolve));
  await page.route(pattern, async (route) => {
    if (route.request().method() === "GET") return route.continue();
    await released;
    await route.continue().catch(() => {}); // already stopped by the page
  });
  return () => release();
};

try {
  token = (await api("post", "/auth/register", { name: "Close Tester", email, password: "Testing123" })).accessToken;
  await desk.addCookies([{ name: "sb_signed_in", value: "1", url: BASE }]);
  await page.addInitScript(() => localStorage.setItem("shiftbuddy.welcomeSeen", "yes"));

  // 1. A save on its way
  await page.goto(`${BASE}/jobs`);
  await page.getByRole("button", { name: "Add Job" }).first().click();
  await sheet().getByLabel("Workplace").fill("Boathouse");
  await sheet().getByLabel("Your role").fill("Barista");
  const releaseSave = await hold("**/api/jobs");
  await sheet().getByRole("button", { name: "Add", exact: true }).click();
  await page.waitForTimeout(300);
  check("saving: Close is off", await sheet().getByRole("button", { name: "Close" }).isDisabled());
  check("saving: Cancel is off", await sheet().getByRole("button", { name: "Cancel" }).isDisabled());
  await page.keyboard.press("Escape");
  await page.mouse.click(20, 450); // outside the panel
  await page.waitForTimeout(400);
  check("saving: Esc and a click outside don't close it", (await sheet().count()) === 1 && (await sheet().getByLabel("Workplace").inputValue()) === "Boathouse");
  await shot("close-saving");

  // 3. Leaving the page meanwhile asks first
  const asked = new Promise((resolve) => {
    page.once("dialog", async (dialog) => {
      resolve(dialog.type());
      await dialog.dismiss(); // stay
    });
    setTimeout(() => resolve("none"), 3000);
  });
  await page.close({ runBeforeUnload: true });
  check("leaving the page while saving asks first", (await asked) === "beforeunload");

  releaseSave();
  await sheet().waitFor({ state: "detached" });
  check("the save answers: the panel closes by itself", true);
  await page.getByRole("button", { name: /Boathouse/ }).waitFor();
  check("and the job is there, once", (await api("get", "/jobs")).length === 1);
  await page.unroute("**/api/jobs");

  // 2. Scan reading
  let stopped = false;
  page.on("requestfailed", (request) => request.url().includes("/api/ocr/") && (stopped = true));
  const releaseRead = await hold("**/api/ocr/**");
  await page.goto(`${BASE}/shifts`);
  await page.getByRole("button", { name: "Scan Schedule" }).first().click();
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
  await sheet().locator("input[type=file]").setInputFiles({ name: "schedule.png", mimeType: "image/png", buffer: png });
  await sheet().getByLabel("Your name on the schedule").fill("Close Tester");
  await sheet().getByRole("button", { name: "Read Shifts" }).click();
  await sheet().getByText("Reading your schedule…").waitFor();

  await sheet().getByRole("button", { name: "Close" }).click();
  await question().waitFor();
  check("reading: Close asks first", await question().getByText("Stop reading this schedule?").isVisible());
  await shot("close-stop-question");
  await question().getByRole("button", { name: "Keep Waiting" }).click();
  await question().waitFor({ state: "detached" });
  check("Keep Waiting: still reading", await sheet().getByText("Reading your schedule…").isVisible());

  await page.keyboard.press("Escape");
  await question().waitFor();
  check("Esc asks too", await question().getByText("Stop reading this schedule?").isVisible());
  await question().getByRole("button", { name: "Stop and Close" }).click();
  await sheet().waitFor({ state: "detached" });
  await page.waitForTimeout(300);
  check("Stop and Close: the panel closes", (await sheet().count()) === 0);
  check("and the request is really stopped", stopped);
  check("no wake-up banner from a stop", (await page.getByText(/waking up|isn’t answering/i).count()) === 0);
  releaseRead();

  // 4. The server has a bad moment just as the app opens
  await page.route("**/api/auth/refresh-token", (route) => route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ success: false, message: "Test stop" }) }));
  await page.goto(`${BASE}/home`);
  await page.getByText("Can’t reach ShiftBuddy right now", { exact: false }).waitFor();
  check("a 500 on the session check: still signed in, with Try Again (not the login page)", !page.url().includes("/login") && (await page.locator('[data-buddy="worried"]').count()) === 1);
  check("the sign-in hint is kept", (await desk.cookies()).some((cookie) => cookie.name === "sb_signed_in"));
  await page.unroute("**/api/auth/refresh-token");
  await page.getByRole("button", { name: "Try Again" }).click();
  await page.getByRole("link", { name: "Home" }).first().waitFor();
  check("Try Again: back in, no password needed", page.url().endsWith("/home"));

  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (error) {
  failed++;
  console.log(`FAIL  ${error.message}`);
  if (!page.isClosed()) await shot("close-failure");
} finally {
  if (token) {
    const gone = await desk.request.post(`${BASE}/api/account/deletion`, { headers: { Authorization: `Bearer ${token}` }, data: { password: "Testing123" } });
    console.log(`cleanup: test account deleted (${gone.status()})`);
  }
  await browser.close();
}

console.log(failed ? `\n${failed} check(s) failed` : "\nAll closing checks passed");
process.exit(failed ? 1 : 0);
