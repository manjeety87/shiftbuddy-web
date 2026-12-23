// Buddy, the mascot, and the new icon (docs/BUDDY_PLAN.md).
//   node e2e/buddy.mjs         (expects the site on http://localhost:3210)
// 1. The icon files are served and linked; the sidebar shows the new mark.
// 2. Buddy in each place: welcome (wave), Jobs empty (wave), Home and Shifts with nothing
//    coming up (sleep), Sharing with nobody sharing (sleep), Scan while reading (think).
// 3. "You're all set" shows once when Getting started finishes, only for a browser that
//    saw it unfinished.
// 4. Worried when something fails: Scan, a page that cannot load, 404.
// 5. Stands still under reduced motion, follows a dark theme, fits a phone.
// 6. The look is on the account: another browser gets it, someone else's on a shared computer doesn't stick.
// 7. Overlapping shifts: worried, and happy once they no longer clash.
// One @test.local account, deleted after. SHOTS=<folder> saves pictures.
import { chromium, devices } from "playwright";
import { inspect } from "./inspect.mjs";
import { hideDevBadge } from "./devBadge.mjs";

const BASE = process.env.BASE_URL ?? "http://localhost:3210";
const SHOTS = process.env.SHOTS;
const email = `web-buddy-${Date.now()}@test.local`;
const HOUR = 3600000;
const at = (hoursFromNow) => new Date(Date.now() + hoursFromNow * HOUR).toISOString();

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
const buddy = (mood, p = page) => p.locator(`main [data-buddy="${mood}"], dialog[open] [data-buddy="${mood}"]`).first();
const shot = async (name, p = page) => SHOTS && (await p.screenshot({ path: `${SHOTS}/${name}.png` }));

try {
  // 1. Icons
  for (const [path, type] of [
    ["/icon.svg", "image/svg+xml"],
    ["/apple-icon.png", "image/png"],
    ["/favicon.ico", "image/"],
  ]) {
    const response = await desk.request.get(`${BASE}${path}`);
    check(`${path} is served (${response.status()} ${response.headers()["content-type"]})`, response.ok() && response.headers()["content-type"].startsWith(type));
  }
  await page.goto(`${BASE}/login`);
  // As the server sends it (in the page, the tab's icon is then redrawn in the theme's colours)
  const html = await (await desk.request.get(`${BASE}/login`)).text();
  const links = [...html.matchAll(/<link[^>]+rel="(?:icon|apple-touch-icon)"[^>]*href="([^"]+)"/g)].map((match) => match[1]);
  check("the sign-in page shows the new mark, not the letter S", (await page.locator("svg[aria-hidden]").count()) >= 1 && (await page.getByText("S", { exact: true }).count()) === 0);
  check("the page links the SVG icon and the home-screen icon", links.some((href) => href.startsWith("/icon.svg")) && links.some((href) => href.startsWith("/apple-icon.png")), links.join(", "));

  token = (await api("post", "/auth/register", { name: "Buddy Tester", email, password: "Testing123" })).accessToken;
  await desk.addCookies([{ name: "sb_signed_in", value: "1", url: BASE }]);
  // Getting started is then two steps (job, shift), so this test can finish it
  await api("patch", "/auth/profile", { features: { leaveBy: false, timesheet: false } });

  // 2. A new account: the welcome opens with Buddy waving
  await page.goto(`${BASE}/home`);
  const welcome = page.locator("dialog[open]").last();
  await welcome.waitFor();
  check("the welcome's first slide has Buddy waving", await buddy("wave").isVisible());
  check("Buddy is hidden from screen readers", (await buddy("wave").getAttribute("aria-hidden")) === "true");
  await shot("buddy-welcome");
  await welcome.getByRole("button", { name: "Close" }).first().click();
  await welcome.waitFor({ state: "detached" });
  const logo = page.locator("aside a[href='/home']").first();
  check("the sidebar logo is the new mark, not the letter S", (await logo.locator("svg").count()) === 1 && (await logo.innerText()).trim() === "ShiftBuddy", await logo.innerText());

  // The tab's icon follows the theme (the files stay fixed green)
  const tabIcon = () => page.evaluate(() => [...document.querySelectorAll('link[rel~="icon"]')].map((link) => link.getAttribute("href")));
  const primaryHex = () =>
    page.evaluate(() => {
      const c = document.createElement("canvas").getContext("2d");
      c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--primary").trim();
      c.fillRect(0, 0, 1, 1);
      return "#" + [...c.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((n) => n.toString(16).padStart(2, "0")).join("");
    });
  await page.waitForTimeout(300);
  const before = await tabIcon();
  const themeHex = await primaryHex();
  check("the tab's icon is drawn in the theme's colour", before.length > 0 && before.every((href) => href.startsWith("data:image/svg+xml") && decodeURIComponent(href).includes(`fill="${themeHex}"`)), before[0]?.slice(0, 80));
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "clayStudio"));
  await page.waitForTimeout(300);
  const after = await tabIcon();
  const newHex = await primaryHex();
  check("a new theme redraws the tab's icon in its colour", newHex !== themeHex && decodeURIComponent(after[0]).includes(`fill="${newHex}"`));
  await page.reload();

  await page.goto(`${BASE}/jobs`);
  await buddy("wave").waitFor();
  check("Jobs with none yet: Buddy waves", await buddy("wave").isVisible());

  await page.goto(`${BASE}/sharing`);
  await buddy("sleep").waitFor();
  check("Sharing with nobody sharing: Buddy sleeps", await page.getByText("Nobody is sharing a schedule with you yet.").isVisible());

  const job = await api("post", "/jobs", { title: "Barista", companyName: "Corner Cafe" });
  // The browser saw Getting started unfinished
  await page.goto(`${BASE}/home`);
  await page.getByText("Getting started").first().waitFor();
  check("Home remembers the checklist was seen unfinished", (await page.evaluate(() => localStorage.getItem("shiftbuddy.guideProgress"))) === "started");

  await page.goto(`${BASE}/shifts`);
  await buddy("sleep").waitFor();
  check("Shifts with nothing coming up: Buddy sleeps", await page.getByText("No shifts coming up").first().isVisible());
  await shot("buddy-shifts-empty");

  // Reduced motion: still, in the finished pose
  await page.emulateMedia({ reducedMotion: "reduce" });
  const still = await page.evaluate(() => [...document.querySelectorAll("[data-buddy] *")].every((el) => getComputedStyle(el).animationName === "none"));
  check("under reduced motion Buddy stands still", still);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const moving = await page.evaluate(() => getComputedStyle(document.querySelector("[data-buddy] .sb-breathe")).animationName);
  check("otherwise it breathes", moving === "sb-breathe", moving);

  // A dark theme: the face is the page colour, so it changes with it
  const faceAndPage = () =>
    page.evaluate(() => {
      const probe = document.createElement("div");
      probe.style.color = "var(--background)";
      document.body.append(probe);
      const pageColour = getComputedStyle(probe).color;
      probe.remove();
      return [getComputedStyle(document.querySelector("[data-buddy] circle:nth-of-type(2)")).fill, pageColour];
    });
  const [lightFace, lightPage] = await faceAndPage();
  await page.evaluate(() => (document.documentElement.dataset.mode = "dark"));
  const [darkFace, darkPage] = await faceAndPage();
  check("Buddy's face follows the theme into dark", lightFace === lightPage && darkFace === darkPage && lightFace !== darkFace, `${lightFace} / ${darkFace}`);
  await shot("buddy-shifts-dark");
  await page.evaluate(() => (document.documentElement.dataset.mode = "light"));

  // Scan: Buddy thinks while the photo is read (the read is held back so it can be seen)
  let releaseRead;
  await page.route("**/api/ocr/**", async (route) => {
    await new Promise((resolve) => (releaseRead = resolve));
    await route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ success: false, message: "Test stop" }) });
  });
  await page.goto(`${BASE}/shifts`);
  await page.getByRole("button", { name: "Scan Schedule" }).first().click();
  const scan = page.locator("dialog[open]").last();
  await scan.waitFor();
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
  await scan.locator("input[type=file]").setInputFiles({ name: "schedule.png", mimeType: "image/png", buffer: png });
  await scan.getByLabel("Your name on the schedule").fill("Buddy Tester");
  await scan.getByRole("button", { name: "Read Shifts" }).click();
  await scan.locator('[data-buddy="think"]').waitFor();
  check("Scan: Buddy thinks while the photo is read", await scan.getByText("Reading your schedule…").isVisible());
  await shot("buddy-scan-reading");
  releaseRead?.();
  await scan.getByLabel("Your name on the schedule").waitFor();
  check("after a failed read the form comes back with the name kept", (await scan.getByLabel("Your name on the schedule").inputValue()) === "Buddy Tester");
  check("a failed read: Buddy looks worried and says sorry", (await scan.locator('[data-buddy="worried"]').isVisible()) && (await scan.getByText("Sorry, that didn’t work").isVisible()));
  check("and the button offers Try Again", await scan.getByRole("button", { name: "Try Again" }).isVisible());
  await shot("buddy-scan-failed");
  await page.unroute("**/api/ocr/**");
  await page.keyboard.press("Escape");

  // Slow loading: a list's placeholder rows get Buddy running after a second, never before
  await page.route("**/api/shifts?**", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2500));
    await route.continue().catch(() => {});
  });
  await page.goto(`${BASE}/shifts`);
  await page.locator("[aria-busy]").first().waitFor();
  check("a quick load shows no Buddy (first second)", (await page.locator('[aria-busy] [data-buddy="loading"]').count()) === 0);
  await page.locator('[aria-busy] [data-buddy="loading"]').first().waitFor();
  check("a slow load: Buddy runs on the placeholder rows with “Loading…”", await page.locator("[aria-busy]").getByText("Loading…").first().isVisible());
  check("the sweep goes round", (await page.evaluate(() => getComputedStyle(document.querySelector("[aria-busy] .sb-sweep")).animationName)) === "sb-sweep");
  await shot("buddy-slow-list");
  await page.unroute("**/api/shifts?**");

  // The first screen while the session is checked, on a slow connection
  await page.route("**/api/auth/me", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2500));
    await route.continue().catch(() => {});
  });
  await page.goto(`${BASE}/home`);
  await page.getByText("Getting your shifts…").waitFor();
  check("startup on a slow connection: Buddy running and “Getting your shifts…”", (await page.locator('[role=status] [data-buddy="loading"]').count()) === 1);
  await shot("buddy-startup");
  await page.unroute("**/api/auth/me");
  // Let startup finish before leaving: leaving mid-refresh can sign out (backend race, BACKLOG 5.14)
  await page.getByRole("link", { name: "Home" }).first().waitFor();

  // A page that can't load: Buddy worried beside the message and Try Again
  await page.route("**/api/jobs**", (route) => route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ success: false, message: "Test stop" }) }));
  await page.goto(`${BASE}/jobs`);
  await page.getByRole("alert").filter({ has: page.locator('[data-buddy="worried"]') }).first().waitFor();
  check("a load failure: Buddy looks worried, with Try Again", await page.getByRole("alert").getByRole("button", { name: "Try Again" }).first().isVisible());
  await shot("buddy-load-error");
  await page.unroute("**/api/jobs**");

  // An address that leads nowhere
  await page.goto(`${BASE}/no-such-page-${Date.now()}`);
  await page.getByText("This page doesn’t exist").waitFor();
  check("404: Buddy looks worried", await buddy("worried").isVisible());
  await shot("buddy-404");

  // Phone: the empty Home fits, Buddy included
  const phone = await browser.newContext({ ...devices["iPhone 13"], viewport: { width: 375, height: 667 } });
  await hideDevBadge(phone);
  // Its own sign-in: two browsers sharing one refresh cookie take turns signing each other out
  const login = await phone.request.post(`${BASE}/api/auth/login`, { data: { email, password: "Testing123" }, headers: { "X-Auth-Transport": "cookie" } });
  check("the phone signs in", login.ok(), `${login.status()}`);
  await phone.addCookies([{ name: "sb_signed_in", value: "1", url: BASE }]);
  const mobile = await phone.newPage();
  await mobile.goto(`${BASE}/shifts`);
  await buddy("sleep", mobile).waitFor();
  const problems = await mobile.evaluate(inspect);
  check("Shifts, empty, fits a 375×667 phone", problems.length === 0, problems.join(" | "));
  await shot("buddy-shifts-375", mobile);
  await mobile.goto(`${BASE}/settings#customize`);
  await mobile.locator("section[aria-labelledby=customize-buddy-title]").getByRole("button", { name: "Change" }).click();
  await mobile.locator("dialog[open]").last().waitFor();
  await mobile.waitForTimeout(500);
  const pickerProblems = await mobile.evaluate(inspect);
  check("the Buddy picker fits a 375×667 phone", pickerProblems.length === 0, pickerProblems.join(" | "));

  // Every chip, first to last, then a swipe past the end: the panel never slides (Mann's phone, 2026-12-19)
  {
    const strip = mobile.locator("dialog[open]").last().locator("[role=radiogroup]:visible").first().locator("label");
    const total = await strip.count();
    const slid = [];
    for (let i = 0; i < total; i++) {
      await strip.nth(i).tap();
      await mobile.waitForTimeout(350); // the chip row's smooth scroll
      const found = await mobile.evaluate(inspect);
      if (found.length) slid.push(`chip ${i + 1}: ${found[0]}`);
    }
    await mobile.evaluate(() => {
      const target = [...document.querySelectorAll("dialog[open] .grid")].find((el) => el.getBoundingClientRect().height > 100);
      const touch = (x) => new Touch({ identifier: 1, target, clientX: x, clientY: 300 });
      target.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [touch(300)], changedTouches: [touch(300)] }));
      target.dispatchEvent(new TouchEvent("touchend", { bubbles: true, touches: [], changedTouches: [touch(120)] }));
    });
    await mobile.waitForTimeout(350);
    const wrapped = await mobile.evaluate(inspect);
    if (wrapped.length) slid.push(`swipe past the last: ${wrapped[0]}`);
    check(`the Buddy picker on a phone: tapping all ${total} chips and swiping past the last, the panel stays put`, slid.length === 0, slid.slice(0, 3).join(" | "));
  }
  await shot("buddy-picker-375", mobile);
  await phone.close();

  // Missed and past, with nothing in them
  await page.goto(`${BASE}/shifts`);
  await buddy("sleep").waitFor(); // Upcoming has loaded (nothing coming up), so the tabs answer
  // The label of the segmented control. Seen twice in full runs (never alone): the page was back on Upcoming
  // a moment later; if so, click again and say so, rather than fail on something this check isn't about
  const empty = page.getByText("No missed shifts this year");
  let tries = 0;
  while (tries < 3 && !(await empty.isVisible())) {
    tries++;
    await page.getByText("Missed", { exact: true }).first().click();
    await empty.waitFor({ timeout: 8000 }).catch(() => {});
  }
  if (tries > 1) console.log(`  note: the Missed tab needed ${tries} clicks`);
  // Waits, not one reading: the list can reload for a moment right after the tab changes (2026-12-23: failed 3 runs in 4)
  const happy = await page.locator("main").filter({ has: empty }).locator('[data-buddy="happy"]').first().waitFor({ timeout: 8000 }).then(() => true, () => false);
  check("no missed shifts: Buddy is happy", happy);
  await shot("buddy-missed-happy");

  // The look is on the account. First: what another person left on this browser is not mine
  const look = (p = page) => p.locator('main [data-buddy="sleep"]').first().getAttribute("data-look");
  const leftHere = (owner) =>
    page.evaluate((id) => {
      localStorage.setItem("shiftbuddy.buddyLook", "bear");
      if (id) localStorage.setItem("shiftbuddy.buddyOwner", id);
      else localStorage.removeItem("shiftbuddy.buddyOwner");
    }, owner);
  const settled = (id, p = page) => p.waitForFunction((want) => document.querySelector('main [data-buddy="sleep"]')?.getAttribute("data-look") === want, id);
  await leftHere("somebody-else");
  await page.goto(`${BASE}/shifts`);
  await settled("stopwatch");
  check("a look left by someone else on this browser goes back to the default", (await look()) === "stopwatch" && (await api("get", "/auth/me")).buddyLook === null);
  // A pick from before accounts kept it moves up to the account
  await leftHere(null);
  const movedUp = page.waitForResponse((response) => response.url().endsWith("/auth/profile") && response.request().postData()?.includes("buddyLook"));
  await page.goto(`${BASE}/shifts`);
  await movedUp;
  check("a pick made before accounts kept it moves to the account", (await api("get", "/auth/me")).buddyLook === "bear" && (await look()) === "bear");
  await api("patch", "/auth/profile", { buddyLook: "stopwatch", buddyLoading: "sweep" });

  // Your Buddy: Settings › Customize, fifteen looks, every mood in each, saved and used everywhere
  await page.goto(`${BASE}/settings#customize`);
  const card = page.locator("section[aria-labelledby=customize-buddy-title]");
  await card.waitFor();
  check("Customize has a Buddy card", await card.getByText("Stopwatch", { exact: false }).first().isVisible());
  await card.getByRole("button", { name: "Change" }).click();
  const picker = page.locator("dialog[open]").last();
  await picker.waitFor();
  await page.waitForTimeout(400);
  const looks = picker.getByRole("radiogroup", { name: "Buddy looks" }).filter({ visible: true }).getByRole("radio");
  check("the picker offers 15 looks", (await looks.count()) === 15, `${await looks.count()}`);
  check("each look is shown in all 7 moods", (await picker.locator("figure [data-buddy]").count()) === 7);
  check("the loading choice offers 5 ways", (await picker.getByRole("radiogroup", { name: "How Buddy shows loading" }).getByRole("radio").count()) === 5);
  await picker.getByText("Cat", { exact: true }).first().click();
  check("picking a look redraws the moods in it", (await picker.locator('figure [data-look="cat"]').count()) === 7);
  await picker.getByText("Bounce", { exact: true }).click();
  check("the loading preview follows the choice", (await picker.locator("figure .sb-bounce").count()) === 1);
  await shot("buddy-picker");
  for (const id of await picker.locator("input[name=buddy-look-list]").evaluateAll((inputs) => inputs.map((input) => input.value))) {
    await picker.locator(`input[name=buddy-look-list][value=${id}]`).evaluate((input) => input.click());
    if (SHOTS) await picker.locator("figure").first().locator("..").screenshot({ path: `${SHOTS}/look-${id}.png` });
  }
  await picker.getByText("Cat", { exact: true }).first().click();
  await page.route("**/api/auth/profile", (route) => route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ success: false, message: "Test stop" }) }));
  await picker.getByRole("button", { name: "Save" }).click();
  await picker.getByText("Test stop").waitFor();
  check("a save that fails says so and changes nothing", (await page.evaluate(() => localStorage.getItem("shiftbuddy.buddyLook"))) === "stopwatch");
  await page.unroute("**/api/auth/profile");
  await picker.getByRole("button", { name: "Save" }).click();
  await picker.waitFor({ state: "detached" });
  const account = await api("get", "/auth/me");
  check("Save puts it on the account", account.buddyLook === "cat" && account.buddyLoading === "bounce", JSON.stringify([account.buddyLook, account.buddyLoading]));
  {
    const elsewhere = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await hideDevBadge(elsewhere);
    await elsewhere.request.post(`${BASE}/api/auth/login`, { data: { email, password: "Testing123" }, headers: { "X-Auth-Transport": "cookie" } });
    await elsewhere.addCookies([{ name: "sb_signed_in", value: "1", url: BASE }]);
    const other = await elsewhere.newPage();
    await other.goto(`${BASE}/shifts`);
    await settled("cat", other);
    check("another browser shows the same Buddy", (await look(other)) === "cat");
    await elsewhere.close();
  }
  check("Save keeps the look and the loading", (await page.evaluate(() => [localStorage.getItem("shiftbuddy.buddyLook"), localStorage.getItem("shiftbuddy.buddyLoading")].join())) === "cat,bounce");
  await page.goto(`${BASE}/shifts`);
  await buddy("sleep").waitFor();
  check("the whole app uses the new look", (await page.locator('main [data-buddy="sleep"]').getAttribute("data-look")) === "cat");
  check("the logo stays the stopwatch", (await page.locator("aside a[href='/home']").first().locator("[data-look]").count()) === 0);
  await api("patch", "/auth/profile", { buddyLook: "stopwatch", buddyLoading: "sweep" });

  // 3. The last step done: "You're all set", once
  await api("post", "/shifts", { jobId: job.id, startTime: at(30), endTime: at(36) });
  await page.goto(`${BASE}/home`);
  await page.getByText("You’re all set").waitFor();
  check("finishing Getting started: Buddy celebrates", await buddy("celebrate").isVisible());
  await shot("buddy-all-set");
  await page.waitForTimeout(300);
  check("it is marked as shown", (await page.evaluate(() => localStorage.getItem("shiftbuddy.guideProgress"))) === "celebrated");
  await page.reload();
  await page.locator("main h1, main h2").first().waitFor();
  await page.waitForTimeout(1500);
  check("and never shows again", (await page.getByText("You’re all set").count()) === 0);

  // A browser that never saw the checklist unfinished doesn't get it
  await page.evaluate(() => localStorage.removeItem("shiftbuddy.guideProgress"));
  await page.reload();
  await page.waitForTimeout(1500);
  check("someone who finished before never gets it", (await page.getByText("You’re all set").count()) === 0);

  // Two shifts at the same time
  const clash = await api("post", "/shifts", { jobId: job.id, startTime: at(31), endTime: at(35), allowOverlap: true });
  await page.goto(`${BASE}/home`);
  await page.getByText(/Corner Cafe and Corner Cafe overlap/).first().click();
  await buddy("worried").waitFor();
  check("overlapping shifts: Buddy looks worried beside what's wrong", await page.getByText(/in two places at once/).isVisible());
  await page.waitForTimeout(400);
  await shot("buddy-overlap");
  check("the overlap panel has nothing cut off", (await page.evaluate(inspect)).length === 0, (await page.evaluate(inspect)).join(" | "));
  await api("delete", `/shifts/${clash.id}`);
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await page.getByText("All clear").waitFor();
  check("once they no longer clash: Buddy is happy", await buddy("happy").isVisible());

  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (error) {
  failed++;
  console.log(`FAIL  ${error.message}`);
  await shot("buddy-failure");
} finally {
  if (token) {
    const gone = await desk.request.post(`${BASE}/api/account/deletion`, { headers: { Authorization: `Bearer ${token}` }, data: { password: "Testing123" } });
    console.log(`cleanup: test account deleted (${gone.status()})`);
  }
  await browser.close();
}

console.log(failed ? `\n${failed} check(s) failed` : "\nAll Buddy checks passed");
process.exit(failed ? 1 : 0);
