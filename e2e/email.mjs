// Shifts from email.
//   node e2e/email.mjs        (expects the site on http://localhost:3210)
// 1. Settings › Features › Shifts from email: Get My Address shows it; Gmail's confirmation
//    shows as a Confirm button with its code.
// 2. Home's "From your email" card: Review opens the check-the-shifts table with the email's
//    shifts; Add saves them (the real backend) and the email leaves the card.
// 3. ✕ waves an email away.
// 4. On a phone the card fits, with nothing sideways.
// The email-import answers are made up here (no Resend); the shifts are saved for real.
// One @test.local account, deleted after. SHOTS=<folder> saves pictures.
import { chromium } from "playwright";
import { hideDevBadge } from "./devBadge.mjs";

const BASE = process.env.BASE_URL ?? "http://localhost:3210";
const SHOTS = process.env.SHOTS;
const email = `web-email-${Date.now()}@test.local`;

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
const sheet = () => page.locator("dialog[open]:not([role=alertdialog])").last();
const card = () => page.getByTestId("email-imports");
const shot = async (target, name) => SHOTS && (await target.waitForTimeout(300), await target.screenshot({ path: `${SHOTS}/${name}.png` }));

// What the backend would answer, kept here so the steps can change it
const ADDRESS = "k7m2q4xw9a3bz5ty8cde@shifts.example.test";
let state;
const marked = [];
const route = async (target) => {
  await target.route("**/api/email-import**", async (request) => {
    const method = request.request().method();
    const path = new URL(request.request().url()).pathname;
    if (method === "PATCH") {
      const id = path.split("/").pop();
      const { status } = request.request().postDataJSON();
      marked.push(`${id}:${status}`);
      state.imports = state.imports.filter((item) => item.id !== id);
      return request.fulfill({ json: { success: true, data: { id, status } } });
    }
    if (method === "POST") state.address = ADDRESS;
    return request.fulfill({ json: { success: true, data: state } });
  });
};
const dollarama = (id, jobId) => ({
  id,
  receivedAt: new Date().toISOString(),
  fromAddress: "dimensions@dollarama.com",
  subject: "Dollarama : Your schedule - Votre horaire",
  reader: "dimensions",
  periodStart: "2026-12-21",
  periodEnd: "2026-12-27",
  shifts: [
    [10, 13, 21],
    [11, 13, 18],
    [13, 12, 20],
  ].map(([day, from, to]) => ({ startTime: at(day, from), endTime: at(day, to), notes: "Dollarama · store 0523 · 8h paid", needsReview: false, suggestedJobId: jobId })),
});

try {
  token = (await api("post", "/auth/register", { name: "Email Tester", email, password: "Testing123" })).accessToken;
  await desk.addCookies([{ name: "sb_signed_in", value: "1", url: BASE }]);
  await page.addInitScript(() => localStorage.setItem("shiftbuddy.welcomeSeen", "yes"));
  await route(page);
  const job = await api("post", "/jobs", { title: "Cashier", companyName: "Dollarama", color: "#15803D" });

  // 1. Settings: the address, then Gmail's confirmation
  state = { enabled: true, address: null, confirmation: null, lastEmailAt: null, imports: [] };
  await page.goto(`${BASE}/settings#features`);
  const setUp = page.getByRole("button", { name: "Set Up…" });
  const listed = await setUp.waitFor({ timeout: 10000 }).then(() => true, () => false);
  check("Settings › Features has Shifts from email", listed);
  if (listed) {
    await setUp.click();
    await sheet().getByRole("button", { name: "Get My Address" }).click();
    const address = await sheet().getByTestId("email-import-address").innerText().catch(() => "");
    check("Get My Address shows the private address", address === ADDRESS, address);
    check("the steps link to Gmail’s forwarding settings and the Dollarama search", (await sheet().locator('a[href*="#settings/fwdandpop"]').count()) === 1 && (await sheet().locator('a[href*="from%3ADimensions%40dollarama.com"]').count()) === 1);
    check("before Gmail answers, it says it is waiting", await sheet().getByText(/Waiting for the first email/).isVisible());
    await shot(page, "email-settings-address");

    state.confirmation = { url: "https://mail-settings.google.com/mail/vf-abc", code: "428391573", receivedAt: new Date().toISOString() };
    await sheet().getByText("Gmail sent a confirmation").waitFor({ timeout: 10000 }).catch(() => undefined);
    const confirm = sheet().getByRole("link", { name: "Confirm in Gmail" });
    check("Gmail’s confirmation appears by itself, as a Confirm button and its code", (await confirm.getAttribute("href").catch(() => null)) === state.confirmation.url && (await sheet().getByText("428391573").isVisible()));
    await shot(page, "email-settings-confirm");
    await page.keyboard.press("Escape");
  }

  // 2. Home: review and add
  state.imports = [dollarama("11111111-1111-4111-8111-111111111111", job.id)];
  await page.goto(`${BASE}/home`);
  const shown = await card().waitFor({ timeout: 10000 }).then(() => true, () => false);
  check("Home shows “From your email”", shown);
  if (shown) {
    const line = await card().innerText();
    check("one line: the sender, the week and how many shifts", /Dollarama/.test(line) && /Dec 21.27/.test(line) && /3 shifts/.test(line), line);
    await shot(page, "email-home-card");
    await card().getByRole("button", { name: /^Review/ }).click();
    await sheet().getByText("Check the Shifts").waitFor();
    const text = await sheet().innerText();
    check("Review opens the check-the-shifts table, from Dollarama’s email", /3 shifts/.test(text) && /read from Dollarama’s email/.test(text), text.slice(0, 200));
    await shot(page, "email-review");
    await sheet().getByRole("button", { name: /^Add 3 Shifts/ }).click();
    await sheet().waitFor({ state: "detached" });
    const saved = (await api("get", "/shifts")).length;
    check("Add saves the three shifts", saved === 3, `${saved} saved`);
    check("the email is marked added and leaves Home", marked.includes("11111111-1111-4111-8111-111111111111:ADDED") && (await card().waitFor({ state: "detached", timeout: 5000 }).then(() => true, () => false)), marked.join(","));
  }

  // 3. ✕ waves one away
  state.imports = [dollarama("22222222-2222-4222-8222-222222222222", job.id)];
  await page.goto(`${BASE}/home`);
  if (await card().waitFor({ timeout: 10000 }).then(() => true, () => false)) {
    await card().getByRole("button", { name: /^Remove/ }).click();
    check("✕ dismisses it", marked.includes("22222222-2222-4222-8222-222222222222:DISMISSED") || (await card().waitFor({ state: "detached", timeout: 5000 }).then(() => marked.includes("22222222-2222-4222-8222-222222222222:DISMISSED"), () => false)), marked.join(","));
  } else check("✕ dismisses it", false, "no card");

  // 4. A phone: the card fits
  state.imports = [dollarama("33333333-3333-4333-8333-333333333333", job.id)];
  for (const width of [320, 390]) {
    const phone = await browser.newContext({ viewport: { width, height: 800 }, hasTouch: true, isMobile: true });
    await hideDevBadge(phone);
    await phone.addCookies([{ name: "sb_signed_in", value: "1", url: BASE }]);
    await phone.addCookies((await desk.cookies()).filter((cookie) => cookie.name !== "sb_signed_in"));
    const small = await phone.newPage();
    await small.addInitScript(() => localStorage.setItem("shiftbuddy.welcomeSeen", "yes"));
    await route(small);
    await small.goto(`${BASE}/home`);
    const phoneCard = small.getByTestId("email-imports");
    const there = await phoneCard.waitFor({ timeout: 10000 }).then(() => true, () => false);
    const fits = there && (await small.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)) && (await phoneCard.evaluate((el) => el.getBoundingClientRect().right <= window.innerWidth + 1));
    check(`${width}px phone: the card shows and nothing goes sideways`, fits);
    if (width === 390) await shot(small, "email-phone-card");
    await phone.close();
  }

  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (error) {
  failed++;
  console.log(`FAIL  ${error.message}`);
} finally {
  if (token) {
    const gone = await desk.request.post(`${BASE}/api/account/deletion`, { headers: { Authorization: `Bearer ${token}` }, data: { password: "Testing123" } });
    console.log(`cleanup: test account deleted (${gone.status()})`);
  }
  await browser.close();
}

console.log(failed ? `\n${failed} failed` : "\nAll passed");
process.exit(failed ? 1 : 0);
