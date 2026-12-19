// Panels can't be closed by accident while work is on its way.
//   node e2e/closing.mjs        (expects the site on http://localhost:3210)
// 1. Saving: Close and Cancel are off and Esc does nothing until the save answers;
//    then the panel closes by itself and the job is there.
// 2. Scan reading a photo: Close asks "Stop reading this schedule?"; Keep Waiting keeps
//    reading, Stop and Close stops the request (not just hides it).
// 3. Leaving the page (closing the tab) while a save is on its way asks first.
// 4. A server error on the session check never signs anyone out: Try Again brings them back.
// 5. A save whose answer is lost: pressing Add again doesn't make a second one (BACKLOG 5.12).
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

  // 5. The save reaches the server, its answer never reaches us (what a 15 s timeout looks like)
  const loseAnswerOnce = async (pattern) => {
    let lost = false;
    await page.route(pattern, async (route) => {
      if (lost || route.request().method() !== "POST") return route.continue();
      lost = true;
      await route.fetch();
      await route.abort();
    });
  };
  const jobsNamed = async (name) => (await api("get", "/jobs")).filter((job) => job.companyName === name).length;
  const fillJob = async (name) => {
    await page.getByRole("button", { name: "Add a job" }).click();
    await sheet().getByLabel("Workplace").fill(name);
    await sheet().getByLabel("Your role").fill("Barista");
    await sheet().getByRole("button", { name: "Add", exact: true }).click();
    await sheet().getByText(/isn’t answering/).waitFor();
  };
  await loseAnswerOnce("**/api/jobs");
  await fillJob("Lost Cafe");
  check("a lost answer: the panel stays and says so, though it was saved", (await jobsNamed("Lost Cafe")) === 1);
  await sheet().getByRole("button", { name: "Add", exact: true }).click();
  await sheet().waitFor({ state: "detached" });
  check("Add again: the panel closes and there is still one job", (await jobsNamed("Lost Cafe")) === 1, `${await jobsNamed("Lost Cafe")} jobs`);
  await page.unroute("**/api/jobs");

  await loseAnswerOnce("**/api/jobs");
  await fillJob("Typo Cafe");
  await sheet().getByLabel("Workplace").fill("Fixed Cafe");
  await sheet().getByRole("button", { name: "Add", exact: true }).click();
  await sheet().getByText(/Your first save went through/).waitFor();
  check("changed after a lost answer: it says the first one is saved, and adds no second", (await jobsNamed("Typo Cafe")) === 1 && (await jobsNamed("Fixed Cafe")) === 0);
  await shot("close-already-saved");
  check("and the list behind already shows it", (await page.getByRole("button", { name: /Typo Cafe/, includeHidden: true }).count()) > 0);
  await sheet().getByRole("button", { name: "Cancel" }).click();
  await question().getByRole("button", { name: "Discard" }).click();
  await sheet().waitFor({ state: "detached" });
  await page.unroute("**/api/jobs");

  // The same on shifts, straight at the API: two at once, and a clash kept on purpose
  {
    const jobId = (await api("get", "/jobs"))[0].id;
    const at = (hours) => new Date(Math.ceil(Date.now() / 3600000) * 3600000 + hours * 3600000).toISOString();
    const post = async (key, data) => {
      const response = await desk.request.post(`${BASE}/api/shifts`, { data: { jobId, ...data }, headers: { Authorization: `Bearer ${token}`, "Idempotency-Key": key } });
      return { status: response.status(), id: (await response.json()).data?.id };
    };
    const shift = { startTime: at(48), endTime: at(54) };
    const twins = await Promise.all([post("e2e-twin-000000000001", shift), post("e2e-twin-000000000001", shift)]);
    check("the same save twice at the same moment: one shift, the same answer", twins.every(({ status }) => status === 201) && twins[0].id === twins[1].id, JSON.stringify(twins));
    const clash = await post("e2e-clash-00000000001", shift);
    const kept = await post("e2e-clash-00000000001", { ...shift, allowOverlap: true });
    const again = await post("e2e-clash-00000000001", { ...shift, allowOverlap: true });
    check("a clash refused, then Save Anyway with the same key: saved once", clash.status === 409 && kept.status === 201 && again.id === kept.id, JSON.stringify([clash, kept, again]));
    const all = await api("get", "/shifts");
    check("two shifts in all", all.length === 2, `${all.length}`);
    // The scan below starts from the empty Shifts page
    for (const { id } of all) await api("delete", `/shifts/${id}`);
  }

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
