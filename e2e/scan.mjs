// Scanning a schedule when there is more than one job (BACKLOG 5.15, 5.16).
//   node e2e/scan.mjs        (expects the site on http://localhost:3210)
// 1. A scanned shift at the same time as another job's is shown, not quietly left out.
//    Nothing is saved until it's answered; Go Back keeps the rows.
// 2. Add Anyway adds it; scanning the same schedule again adds nothing and asks nothing.
// 3. Leave Out adds only the others.
// 4. Read by the quick reader: the panel says to check for missing shifts.
// 5. The panel says how many scans are left today; with none left it can't be pressed.
// The photo's answer is made up here (no Gemini call); the saving is the real backend.
// One @test.local account, deleted after. SHOTS=<folder> saves pictures.
import { chromium } from "playwright";
import { hideDevBadge } from "./devBadge.mjs";

const BASE = process.env.BASE_URL ?? "http://localhost:3210";
const SHOTS = process.env.SHOTS;
const email = `web-scan-${Date.now()}@test.local`;

let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${!ok && detail ? `  → ${detail}` : ""}`);
};

const browser = await chromium.launch();
const desk = await browser.newContext({ viewport: { width: 1280, height: 860 } });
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
const at = (days, hour) => {
  const time = new Date();
  time.setDate(time.getDate() + days);
  time.setHours(hour, 0, 0, 0);
  return time.toISOString();
};
const count = async () => (await api("get", "/shifts")).length;
const sheet = () => page.locator("dialog[open]:not([role=alertdialog])").last();
const question = () => page.locator("dialog[role=alertdialog][open]");
const shot = async (name) => SHOTS && (await page.waitForTimeout(300), await page.screenshot({ path: `${SHOTS}/${name}.png` }));
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

let answer;
/** Opens the panel and "reads" these [day, from, to] shifts, all for `jobId` */
const scan = async (jobId, times, extra = {}) => {
  answer = { success: true, data: { shifts: times.map(([day, from, to]) => ({ startTime: at(day, from), endTime: at(day, to), needsReview: !!extra.quickRead, suggestedJobId: jobId })), ...extra } };
  await page.goto(`${BASE}/shifts`);
  await page.getByRole("button", { name: /^Scan/ }).filter({ visible: true }).first().click();
  await sheet().locator("input[type=file]").setInputFiles({ name: "schedule.png", mimeType: "image/png", buffer: png });
  await sheet().getByRole("button", { name: "Read Shifts" }).click();
  await sheet().getByText("Check the Shifts").waitFor();
};
const add = () => sheet().getByRole("button", { name: /^Add \d+ Shift/ }).click();
const closed = () => sheet().waitFor({ state: "detached" });

try {
  token = (await api("post", "/auth/register", { name: "Scan Tester", email, password: "Testing123" })).accessToken;
  await desk.addCookies([{ name: "sb_signed_in", value: "1", url: BASE }]);
  await page.addInitScript(() => localStorage.setItem("shiftbuddy.welcomeSeen", "yes"));
  await page.route("**/api/ocr/extract-shifts", (route) => route.fulfill({ json: answer }));
  const cafe = await api("post", "/jobs", { title: "Barista", companyName: "Juniper Cafe", color: "#0F766E" });
  const books = await api("post", "/jobs", { title: "Bookseller", companyName: "Harbour Books", color: "#B45309" });
  await api("post", "/shifts", { jobId: books.id, startTime: at(14, 12), endTime: at(14, 18) });

  // 1. Clashing with the other job
  await scan(cafe.id, [[14, 15, 20], [15, 9, 13]]);
  await add();
  const asked = await question().waitFor({ timeout: 5000 }).then(() => true, () => false);
  check("a shift at the same time as another job's: it asks", asked, "no question: it was left out");
  if (asked) {
    const text = await question().innerText();
    check("the question names both jobs and their times", /Juniper Cafe/.test(text) && /Harbour Books/.test(text) && /3:00 PM/.test(text) && /12:00 PM/.test(text), text);
    check("nothing is saved before the answer", (await count()) === 1);
    await shot("scan-clash");
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 780 });
      const wide = await question().evaluate((dialog) => [...dialog.querySelectorAll("button")].filter((button) => button.getBoundingClientRect().right > innerWidth || button.scrollWidth > button.clientWidth + 1).map((button) => button.textContent));
      check(`the answers fit at ${width} px`, wide.length === 0, wide.join(", "));
    }
    await shot("scan-clash-phone");
    await page.setViewportSize({ width: 1280, height: 860 });

    await question().getByRole("button", { name: "Go Back" }).click();
    await question().waitFor({ state: "detached" });
    check("Go Back: the rows are still there, nothing saved", (await sheet().getByRole("button", { name: "Add 2 Shifts" }).isEnabled()) && (await count()) === 1);

    // 2. Add Anyway, then the same schedule again
    await add();
    await question().getByRole("button", { name: "Add Anyway" }).click();
    await closed();
    check("Add Anyway: both are added", (await count()) === 3 && (await page.getByText("Added 2 shifts").isVisible()));

    await scan(cafe.id, [[14, 15, 20], [15, 9, 13]]);
    await add();
    await closed();
    check("the same schedule again: nothing added, nothing asked", (await count()) === 3 && (await page.getByText("Nothing new to add").isVisible()));

    // 3. Leave Out
    await scan(cafe.id, [[14, 10, 13], [16, 9, 13]]);
    await add();
    await question().getByRole("button", { name: "Leave Out" }).click();
    await closed();
    const days = (await api("get", "/shifts")).map((shift) => shift.startTime);
    check("Leave Out: only the free one is added", days.length === 4 && days.includes(at(16, 9)) && !days.includes(at(14, 10)), days.join(" "));
  }

  // 5. Scans left today: the real count first, then made-up ones
  const openScan = async () => {
    await page.goto(`${BASE}/shifts`);
    await page.getByRole("button", { name: /^Scan/ }).filter({ visible: true }).first().click();
    await sheet().locator("input[type=file]").setInputFiles({ name: "schedule.png", mimeType: "image/png", buffer: png });
  };
  await openScan();
  check("a new person has 20 of 20 scans left", await sheet().getByText("20 of 20 scans left today").waitFor().then(() => true, () => false));
  let left = 15;
  await page.route("**/api/ocr/usage*", (route) => route.fulfill({ json: { success: true, data: { limit: 20, left, resetsAt: at(1, 0) } } }));
  await openScan();
  await sheet().getByText("15 of 20 scans left today").waitFor();
  check("some left: Read Shifts can be pressed", await sheet().getByRole("button", { name: "Read Shifts" }).isEnabled());
  await shot("scan-left");
  left = 0;
  await openScan();
  await sheet().getByText(/used all 20 scans for today/).waitFor();
  check("none left: the button says so and is off", await sheet().getByRole("button", { name: "No Scans Left Today" }).isDisabled());
  await page.setViewportSize({ width: 390, height: 780 });
  await shot("scan-none-left-phone");
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.unroute("**/api/ocr/usage*");
  await page.route("**/api/ocr/usage*", (route) => route.fulfill({ status: 404, json: { success: false, message: "Not found" } }));
  await openScan();
  await page.waitForTimeout(500);
  check("an older backend: no count, and scanning still works", (await sheet().getByText(/left today/).count()) === 0 && (await sheet().getByRole("button", { name: "Read Shifts" }).isEnabled()));
  await page.unroute("**/api/ocr/usage*");

  // Apps that don't ask (the phone app, Undo) keep what they had
  const before = await count();
  const old = await api("post", "/shifts/bulk", { shifts: [{ jobId: cafe.id, startTime: at(14, 11), endTime: at(14, 14) }] });
  check("without asking, a clash is still skipped", old.created.length === 0 && old.skipped.length === 1 && (await count()) === before);

  // 4. The quick reader
  await scan(cafe.id, [[20, 9, 13]], { quickRead: true });
  check("read by the quick reader: it says a shift may be missing", await sheet().getByText(/make sure no shift is missing/).isVisible());
  await shot("scan-quick");
  await scan(cafe.id, [[20, 9, 13]]);
  check("a normal read doesn't say so", (await sheet().getByText(/make sure no shift is missing/).count()) === 0);

  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (error) {
  failed++;
  console.log(`FAIL  ${error.message}`);
  if (!page.isClosed()) await shot("scan-failure");
} finally {
  if (token) {
    const gone = await desk.request.post(`${BASE}/api/account/deletion`, { headers: { Authorization: `Bearer ${token}` }, data: { password: "Testing123" } });
    console.log(`cleanup: test account deleted (${gone.status()})`);
  }
  await browser.close();
}
console.log(failed ? `\n${failed} check(s) failed` : "\nAll scan checks passed");
process.exit(failed ? 1 : 0);
