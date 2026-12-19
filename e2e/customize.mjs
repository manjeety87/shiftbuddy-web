// Settings › Customize and the next-shift card's styles.
//   node e2e/customize.mjs         (expects the site on http://localhost:3210)
// 1. Customize is one card, not a wall of previews; Change opens the picker.
// 2. The picker: a list with a pointer, chips and a swipe on a phone; Cancel keeps the
//    style, Save changes what Home shows.
// 3. Every style drawn for real on Home, at phone and desktop widths: nothing hangs off
//    the side, and everything pressable is big enough for a thumb on a phone.
// One @test.local account, deleted after. SHOTS=<folder> saves pictures.
import { chromium, devices } from "playwright";
import { inspect } from "./inspect.mjs";
import { hideDevBadge } from "./devBadge.mjs";

const BASE = process.env.BASE_URL ?? "http://localhost:3210";
const SHOTS = process.env.SHOTS;
const email = `web-cz-${Date.now()}@test.local`;
const HOUR = 3600000;
const at = (hoursFromNow) => new Date(Date.now() + hoursFromNow * HOUR).toISOString();

let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${!ok && detail ? `  → ${detail}` : ""}`);
};

/** Runs in the page: pressable things a thumb can't reliably hit (as phone.mjs). */
const smallTargets = () => {
  const found = [];
  for (const el of document.querySelectorAll("main button, main a[href], main [role=button], main select")) {
    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || el.closest(".sr-only, [aria-hidden=true], [inert]")) continue;
    const box = el.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) continue;
    const inSentence = el.matches("p a, p button");
    if (!inSentence && (box.width < 24 || box.height < 24)) found.push(`too small to tap (${Math.round(box.width)}×${Math.round(box.height)}): "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40)}"`);
  }
  return [...new Set(found)].slice(0, 4);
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
const dialog = () => page.locator("dialog[open]").last();
const saved = (p = page) => p.evaluate(() => localStorage.getItem("shiftbuddy.nextShiftCard"));
// A second browser signs in for itself: two sharing one refresh cookie would take turns signing each other out
const signIn = async (context) => {
  const response = await context.request.post(`${BASE}/api/auth/login`, { data: { email, password: "Testing123" }, headers: { "X-Auth-Transport": "cookie" } });
  if (!response.ok()) throw new Error(`login → ${response.status()}`);
  await context.addCookies([{ name: "sb_signed_in", value: "1", url: BASE }]);
};

try {
  token = (await api("post", "/auth/register", { name: "Customize Tester", email, password: "Testing123" })).accessToken;
  await desk.addCookies([{ name: "sb_signed_in", value: "1", url: BASE }]);
  const job = await api("post", "/jobs", { title: "Sales Associate and Keyholder", companyName: "International Clothiers Yorkdale", latitude: 43.7254, longitude: -79.4522, location: "Yorkdale Shopping Centre, Toronto" });
  await api("post", "/shifts", { jobId: job.id, startTime: at(5), endTime: at(11) });

  // 1. One card in Settings, not twenty-one
  await page.goto(`${BASE}/settings#customize`);
  await page.locator("#customize").waitFor();
  await page.waitForTimeout(800);
  // The card's own group (Buddy has its own above it)
  const height = (await page.locator("section[aria-labelledby=customize-card-title]").boundingBox()).height;
  check(`Customize is one card (${Math.round(height)}px tall, was 4137)`, height < 900);
  check("it names the style in use", await page.locator("#customize").getByText("Route first").first().isVisible());

  // 2. The picker with a pointer: a list of every style beside one preview
  await page.locator("#customize").locator("section[aria-labelledby=customize-card-title]").getByRole("button", { name: "Change" }).click();
  await dialog().waitFor();
  await page.waitForTimeout(400);
  const radios = dialog().getByRole("radio").filter({ visible: true });
  check("the picker lists all 21 styles", (await radios.count()) === 21, `${await radios.count()}`);
  check("one preview, not 21", (await dialog().locator("[inert]").count()) === 1);
  const save = dialog().getByRole("button", { name: "Save" });
  check("Save waits for a different style", await save.isDisabled());
  report("picker at 1440×900", await page.evaluate(inspect));
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/picker-1440.png` });
  await dialog().getByText("Compact", { exact: true }).first().click();
  check("picking shows its name above the preview", await dialog().getByText(/One small row/).first().isVisible());
  await dialog().getByRole("button", { name: "Cancel" }).click();
  await dialog().waitFor({ state: "detached" });
  check("Cancel keeps the old style", (await saved()) === null);

  await page.locator("#customize").locator("section[aria-labelledby=customize-card-title]").getByRole("button", { name: "Change" }).click();
  await dialog().waitFor();
  await dialog().getByText("Poster number", { exact: true }).first().click();
  await dialog().getByRole("button", { name: "Save" }).click();
  await dialog().waitFor({ state: "detached" });
  check("Save keeps the new style", (await saved()) === "poster", `${await saved()}`);
  check("Settings now shows it", await page.locator("#customize").getByText("Poster number").first().isVisible());

  // The picker on a phone: chips over the preview, a swipe steps to the next style
  const phone = await browser.newContext({ ...devices["iPhone 13"], viewport: { width: 375, height: 667 } });
  await hideDevBadge(phone);
  await signIn(phone);
  const mobile = await phone.newPage();
  await mobile.goto(`${BASE}/settings#customize`);
  await mobile.locator("#customize").locator("section[aria-labelledby=customize-card-title]").getByRole("button", { name: "Change" }).click();
  const sheet = mobile.locator("dialog[open]").last();
  await sheet.waitFor();
  await mobile.waitForTimeout(500);
  const chips = sheet.getByRole("radio").filter({ visible: true });
  check("a phone gets the names as chips", (await chips.count()) === 21);
  const problems = [...(await mobile.evaluate(inspect))];
  check("the picker fits a 375×667 phone", problems.length === 0, problems.join(" | "));

  // Every chip, first to last, then a swipe past the end: the panel never slides (Mann's phone, 2026-12-19)
  {
    const strip = sheet.locator("[role=radiogroup]:visible").first().locator("label");
    const total = await strip.count();
    const slid = [];
    for (let i = 0; i < total; i++) {
      await strip.nth(i).tap();
      await mobile.waitForTimeout(350); // the chip row's smooth scroll
      const found = await mobile.evaluate(inspect);
      if (found.length) slid.push(`chip ${i + 1}: ${found[0]}`);
    }
    await mobile.evaluate(() => {
      const target = document.querySelector("dialog[open] [inert]").parentElement // the preview, as above;
      const touch = (x) => new Touch({ identifier: 1, target, clientX: x, clientY: 300 });
      target.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [touch(300)], changedTouches: [touch(300)] }));
      target.dispatchEvent(new TouchEvent("touchend", { bubbles: true, touches: [], changedTouches: [touch(120)] }));
    });
    await mobile.waitForTimeout(350);
    const wrapped = await mobile.evaluate(inspect);
    if (wrapped.length) slid.push(`swipe past the last: ${wrapped[0]}`);
    check(`the card picker on a phone: tapping all ${total} chips and swiping past the last, the panel stays put`, slid.length === 0, slid.slice(0, 3).join(" | "));
  }
  const before = await sheet.getByText(/ of 21$/).textContent();
  // A sideways swipe on the preview, as a thumb makes it
  await mobile.evaluate(() => {
    const target = document.querySelector("dialog[open] [inert]").parentElement;
    const touch = (x) => new Touch({ identifier: 1, target, clientX: x, clientY: 300 });
    target.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [touch(300)], changedTouches: [touch(300)] }));
    target.dispatchEvent(new TouchEvent("touchend", { bubbles: true, touches: [], changedTouches: [touch(120)] }));
  });
  const after = await sheet.getByText(/ of 21$/).textContent();
  check(`a swipe moves to the next style (${before.trim()} → ${after.trim()})`, before !== after);
  if (SHOTS) await mobile.screenshot({ path: `${SHOTS}/picker-375.png` });
  await phone.close();

  // 3. Every style for real on Home
  await page.locator("#customize").locator("section[aria-labelledby=customize-card-title]").getByRole("button", { name: "Change" }).click();
  await dialog().waitFor();
  const ids = await dialog().locator("input[name=card-style-list]").evaluateAll((inputs) => inputs.map((input) => input.value));
  await dialog().getByRole("button", { name: "Cancel" }).click();
  const homePhone = await browser.newContext({ ...devices["iPhone 13"], viewport: { width: 375, height: 667 } });
  await hideDevBadge(homePhone);
  await signIn(homePhone);
  const thumb = await homePhone.newPage();
  for (const id of ids) {
    for (const [p, sizes, tapCheck] of [
      [thumb, [[375, 667], [320, 568]], true],
      [page, [[1024, 768], [1440, 900], [1920, 1080]], false],
    ]) {
      if (!p.url().startsWith(BASE)) await p.goto(`${BASE}/home`);
      await p.evaluate((value) => localStorage.setItem("shiftbuddy.nextShiftCard", value), id);
      await p.goto(`${BASE}/home`);
      await p.getByRole("region", { name: "Next shift" }).first().waitFor();
      for (const [width, h] of sizes) {
        await p.setViewportSize({ width, height: h });
        await p.waitForTimeout(250);
        report(`Home with ${id} at ${width}×${h}`, [...(await p.evaluate(inspect)), ...(tapCheck ? await p.evaluate(smallTargets) : [])]);
        if (SHOTS && (width === 375 || width === 1440)) await p.screenshot({ path: `${SHOTS}/home-${id}-${width}.png` });
      }
    }
  }
  console.log(`(${ids.length} styles on Home)`);
  check(`no page errors (${errors.length})`, errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  if (token) {
    const gone = await desk.request.post(`${BASE}/api/account/deletion`, { headers: { Authorization: `Bearer ${token}` }, data: { password: "Testing123" } });
    console.log(`cleanup: test account deleted (${gone.status()})`);
  }
  await browser.close();
}

function report(where, problems) {
  check(where, problems.length === 0, problems.join(" | "));
}

console.log(failed === 0 ? "\nALL PASSED" : `\n${failed} FAILED`);
process.exit(failed === 0 ? 0 : 1);
