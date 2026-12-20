// The app pictures on the website mockup: real screens of a made-up person's week.
//   node docs/design/website/make-shots.mjs      (site on 3210, API on 5001; OUT=<folder> for the PNGs)
// One @test.local account, deleted after. Shops, names and the schedule are invented. The
// schedule is read by the real scanner once; its answer is kept in OUT and reused on later runs.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { hideDevBadge } from "../../../e2e/devBadge.mjs";

const BASE = process.env.BASE_URL ?? "http://localhost:3210";
const API = process.env.API_URL ?? "http://localhost:5001";
const OUT = process.env.OUT;
if (!OUT) throw new Error("Set OUT to a folder for the PNGs");
const CAFE = "Juniper Cafe";
const BOOKS = "Harbour Books";
const NOW = "2026-12-21T10:05:00-05:00"; // the Monday the pictures are taken on
const on = (day, time) => new Date(`2026-12-${day}T${time}:00-05:00`).toISOString();

const browser = await chromium.launch();

// The paper schedule, as a café would pin it up
const ROWS = [
  ["Alex P.", "OFF", "6–2", "OFF", "12–8", "6–2", "OFF", "OFF"],
  ["Dana K.", "8–4", "OFF", "12–8", "OFF", "12–6", "OFF", "8–4"],
  ["Sam R.", "OFF", "1–7", "7–1", "7–1", "OFF", "OFF", "8–2"],
  ["Jo M.", "8–4", "OFF", "6–2", "OFF", "6–2", "OFF", "12–8"],
];
const DAYS = ["Sun 20", "Mon 21", "Tue 22", "Wed 23", "Thu 24", "Fri 25", "Sat 26"];
const paper = await browser.newPage({ viewport: { width: 900, height: 620 }, deviceScaleFactor: 2 });
await paper.setContent(`<style>body{margin:0;background:#fff;color:#222;font:20px Georgia,serif;padding:44px}h1{font-size:34px;margin:0}p{margin:6px 0 26px}table{border-collapse:collapse;width:100%}td,th{border:1.5px solid #777;padding:17px 8px;text-align:center;font-size:19px}td:first-child,th:first-child{text-align:left;font-weight:700;white-space:nowrap}th{background:#eee}</style>
<h1>${CAFE}</h1><p>Staff schedule, December 20 to 26, 2026</p><table><tr><th>Name</th>${DAYS.map((day) => `<th>${day}</th>`).join("")}</tr>${ROWS.map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join("")}</tr>`).join("")}</table><p style="margin-top:24px">Closed Friday. Swaps: ask the manager by Thursday.</p>`);
await paper.screenshot({ path: `${OUT}/schedule.png` });

const context = await browser.newContext({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 2, timezoneId: "America/Toronto", locale: "en-CA", reducedMotion: "reduce" });
await hideDevBadge(context);
const page = await context.newPage();
page.setDefaultTimeout(20000);
await page.clock.setFixedTime(new Date(NOW));
const email = `sam-${Date.now()}@test.local`;
let token;
const started = Date.now();
const say = (...words) => console.log(`${((Date.now() - started) / 1000).toFixed(1)}s`, ...words);
const api = async (method, path, data) => {
  const response = await context.request[method](`${BASE}/api${path}`, { data, headers: { "X-Auth-Transport": "cookie", ...(token && { Authorization: `Bearer ${token}` }) } });
  const body = await response.json();
  if (!response.ok()) throw new Error(`${method} ${path} → ${response.status()} ${body?.message}`);
  return body.data;
};
const sheet = () => page.locator("dialog[open]").last();
const panel = () => sheet().locator(".modal-panel");
// The card around some words
const card = (words) => () => page.getByText(words).filter({ visible: true }).first().locator("xpath=ancestor::*[contains(concat(' ', @class, ' '), ' surface ')][1]");
const settle = async () => {
  await page.waitForLoadState("networkidle", { timeout: 10000 }).catch(() => undefined);
  await page.evaluate(async () => {
    document.activeElement?.blur();
    const moving = document.getAnimations().filter((one) => one.playState === "running" && one.effect?.getComputedTiming().endTime !== Infinity);
    // A paused or endless one never finishes: two seconds at most
    await Promise.race([Promise.allSettled(moving.map((one) => one.finished)), new Promise((done) => setTimeout(done, 2000))]);
  });
};
// Every picture in light and dark; the app follows the device when the mode is "system"
const both = async (name, target, edge = 0) => {
  for (const mode of ["light", "dark"]) {
    await page.emulateMedia({ colorScheme: mode, reducedMotion: "reduce" });
    await page.waitForFunction((want) => document.documentElement.dataset.mode === want, mode);
    await settle();
    const path = `${OUT}/${name}-${mode}.png`;
    if (!edge) await (target ? target() : page).screenshot({ path });
    else {
      // A ring drawn outside the box is cut off by a picture of the box alone
      const box = await target().boundingBox();
      await page.screenshot({ path, clip: { x: box.x - edge, y: box.y - edge, width: box.width + 2 * edge, height: box.height + 2 * edge } });
    }
  }
  say("shot", name);
};

try {
  token = (await api("post", "/auth/register", { name: "Sam R.", email, password: "Testing123" })).accessToken;
  await api("patch", "/auth/profile", { features: { timesheet: true, pay: true, leaveBy: true, weather: true } });
  await api("put", "/auth/home", { address: "Broadview Station, Toronto", latitude: 43.6769, longitude: -79.3584 });
  const cafe = await api("post", "/jobs", { title: "Barista", companyName: CAFE, hourlyRate: 18.5, color: "#B85C4E", latitude: 43.6672, longitude: -79.4037, location: "Spadina Station, Toronto" });
  const books = await api("post", "/jobs", { title: "Bookseller", companyName: BOOKS, hourlyRate: 19, color: "#5B8A9A", latitude: 43.6389, longitude: -79.3806, location: "Queens Quay, Toronto" });
  const add = (job, day, from, to, more) => api("post", "/shifts", { jobId: job.id, startTime: on(day, from), endTime: on(day, to), ...more });
  await add(books, 20, "12:00", "18:00");
  await add(books, 22, "15:00", "20:00");
  await add(books, 24, "10:00", "16:00");

  await page.addInitScript(() => {
    for (const [key, value] of Object.entries({ mode: "system", welcomeSeen: "yes", gettingStarted: "hidden" })) localStorage.setItem(`shiftbuddy.${key}`, value);
  });
  await page.goto(`${BASE}/shifts`);
  await settle();

  // The real scan, through the real panel
  // (asked of the API directly, then handed to the panel: the local proxy gives up on slow answers)
  const answer = `${OUT}/scan-answer.json`;
  if (!existsSync(answer)) {
    const asked = Date.now();
    const response = await context.request.post(`${API}/api/ocr/extract-shifts`, {
      headers: { Authorization: `Bearer ${token}` },
      multipart: { image: { name: "schedule.png", mimeType: "image/png", buffer: readFileSync(`${OUT}/schedule.png`) }, employeeName: "Sam R.", timeZone: "America/Toronto" },
      timeout: 180000,
    });
    console.log(`scan ${response.status()} in ${((Date.now() - asked) / 1000).toFixed(1)} s`);
    if (!response.ok()) throw new Error(`scan: ${await response.text()}`);
    writeFileSync(answer, await response.text());
  }
  const body = JSON.parse(readFileSync(answer, "utf8"));
  say("scanned", JSON.stringify(body.data.shifts.map(({ startTime, endTime, suggestedJobId, needsReview }) => [startTime, endTime, Boolean(suggestedJobId), needsReview])));
  body.data.shifts.forEach((shift) => (shift.suggestedJobId &&= cafe.id)); // the account is new each run
  await page.route("**/api/ocr/extract-shifts", (route) => route.fulfill({ json: body }));
  await page.getByRole("button", { name: /^Scan/ }).filter({ visible: true }).first().click();
  await sheet().locator("input[type=file]").setInputFiles(`${OUT}/schedule.png`);
  await sheet().getByRole("button", { name: "Read Shifts" }).click();
  await sheet().getByRole("button", { name: /^(Add \d|Choose a job)/ }).waitFor();
  for (const select of await sheet().locator("select").all()) await select.selectOption(cafe.id);
  await both("review-wide", panel);
  await page.setViewportSize({ width: 390, height: 780 });
  await both("review-phone");
  await page.setViewportSize({ width: 1280, height: 860 });
  await sheet().getByRole("button", { name: /^Add \d/ }).click();
  await sheet().waitFor({ state: "detached" });

  // A second job that asks for the same afternoon, kept on purpose
  await add(books, 23, "12:00", "18:00", { allowOverlap: true });

  const trip = page.waitForResponse(/\/leave-plan/, { timeout: 60000 });
  const weather = page.waitForResponse(/\/weather/, { timeout: 60000 });
  await page.goto(`${BASE}/home`);
  await page.getByText(/overlap/).first().waitFor();
  say("trip", (await trip).status(), "weather", (await weather).status());
  await both("home-wide");
  await both("next-shift", card("Leave home by"));
  await both("week", card(/7a – 1p/));
  await both("pay", card("Est. pay"));
  await page.setViewportSize({ width: 390, height: 780 });
  await page.evaluate(() => document.querySelectorAll("*").forEach((el) => (el.scrollTop = 0))); // the card pictures scrolled it
  await both("home-phone");
  await page.goto(`${BASE}/calendar`);
  await both("calendar-phone");
  await page.setViewportSize({ width: 1280, height: 860 });

  await page.goto(`${BASE}/home`);
  await page.getByText(new RegExp(`${CAFE}.*overlap|${BOOKS}.*overlap`)).first().click();
  await sheet().getByText("Ways to fix it").waitFor();
  await both("clash", panel);
  await sheet().getByRole("button", { name: "Done" }).click();

  await page.goto(`${BASE}/shifts`);
  await page.getByRole("button", { name: new RegExp(CAFE) }).filter({ visible: true }).first().click();
  await sheet().getByRole("button", { name: "Route" }).click();
  await sheet().locator(".leaflet-container").waitFor();
  await page.waitForFunction(() => !document.querySelector("dialog[open] .animate-pulse, dialog[open] [class*=skeleton]"), null, { timeout: 60000 });
  await both("route", () => sheet().getByText("Getting home after your shift").locator("xpath=ancestor::div[contains(., 'Catch')][1]"), 3);

  await page.goto(`${BASE}/home`);
  await page.getByRole("button", { name: /Ask Buddy/ }).filter({ visible: true }).first().click();
  const buddy = page.getByRole("region", { name: "Ask Buddy" });
  await buddy.waitFor();
  await both("buddy", () => buddy);
} catch (error) {
  await page.screenshot({ path: `${OUT}/failed.png`, timeout: 5000 }).catch(() => undefined);
  say("FAILED", error.message.split("\n").slice(0, 6).join(" "));
  process.exitCode = 1;
} finally {
  if (token) console.log("cleanup", (await context.request.post(`${BASE}/api/account/deletion`, { data: { password: "Testing123" }, headers: { Authorization: `Bearer ${token}` } })).status());
  await browser.close();
}
