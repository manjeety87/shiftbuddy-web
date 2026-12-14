// Roles: the owner adds and removes an admin (after their password); an admin sees Errors but
// not Admins; anyone else sees no Admin menu and gets the 404 page.
//   BASE_URL=http://localhost:3000 node e2e/roles.mjs
// Needs, on the local API: OWNER_EMAILS=e2e-admin@test.local, and both e2e-admin@test.local and
// e2e-helper@test.local as verified accounts (password Testing123) in the dev database.
import { chromium } from "playwright";
import { hideDevBadge } from "./devBadge.mjs";

const BASE = process.env.BASE_URL ?? "http://localhost:3210";
const PASSWORD = "Testing123";
const OWNER = "e2e-admin@test.local";
const HELPER = "e2e-helper@test.local";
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
const signedIn = async (email, name) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  await hideDevBadge(context);
  const call = (path, data) => context.request.post(`${BASE}/api${path}`, { data, headers: { "X-Auth-Transport": "cookie" } });
  let response = await call("/auth/login", { email, password: PASSWORD });
  if (!response.ok() && name) response = await call("/auth/register", { name, email, password: PASSWORD });
  if (!response.ok()) throw new Error(`sign-in for ${email}: ${response.status()}`);
  await context.addCookies([{ name: "sb_signed_in", value: "1", url: BASE }]);
  const page = await context.newPage();
  return { context, page, token: (await response.json()).data.accessToken };
};
const notFoundPage = (page) => page.getByRole("heading", { name: "This page doesn’t exist" }).waitFor();
const adminLink = (page) => page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Admin" });

const owner = await signedIn(OWNER);
const { page } = owner;

await step("the owner sees Admin in the menu, with Errors and Admins", async () => {
  await page.goto(`${BASE}/home`);
  await adminLink(page).waitFor();
  await adminLink(page).click();
  await page.getByText("You’re an owner").waitFor();
  await page.getByRole("link", { name: /Errors/ }).waitFor();
  await page.getByRole("link", { name: /Admins/ }).waitFor();
});

await step("adding an admin with the wrong password is refused, nothing changes", async () => {
  await page.goto(`${BASE}/admin/people`);
  await page.getByRole("heading", { name: "Owners" }).waitFor();
  await page.getByLabel("Their email").fill(HELPER);
  await page.getByLabel("Your password").fill("wrong-password");
  await page.getByRole("button", { name: "Make admin" }).click();
  await page.getByRole("alert").filter({ hasText: "That password isn’t right" }).waitFor();
  if (await page.getByText(HELPER, { exact: false }).filter({ visible: true }).count() > 1) throw new Error("listed as admin anyway");
});

await step("an address without a verified account can’t be made admin", async () => {
  await page.getByLabel("Their email").fill(`nobody-${Date.now()}@test.local`);
  await page.getByLabel("Your password").fill(PASSWORD);
  await page.getByRole("button", { name: "Make admin" }).click();
  await page.getByRole("alert").filter({ hasText: "No verified ShiftBuddy account" }).waitFor();
});

await step("with the password, the helper becomes an admin and the history says so", async () => {
  await page.getByLabel("Their email").fill(HELPER);
  await page.getByLabel("Your password").fill(PASSWORD);
  await page.getByRole("button", { name: "Make admin" }).click();
  await page.getByRole("button", { name: "Remove" }).waitFor();
  await page.getByText(`${OWNER} made ${HELPER} an admin`).first().waitFor();
});

await step("the admin sees Errors but not Admins; the Admins page is a 404 for them", async () => {
  const helper = await signedIn(HELPER);
  await helper.page.goto(`${BASE}/admin`);
  await helper.page.getByText("You’re an admin.").waitFor();
  await helper.page.getByRole("link", { name: /Errors/ }).waitFor();
  if (await helper.page.getByRole("link", { name: /Admins/ }).count()) throw new Error("an admin sees Admins");
  await helper.page.goto(`${BASE}/admin/errors`);
  await helper.page.getByRole("heading", { name: "Errors" }).waitFor();
  await helper.page.goto(`${BASE}/admin/people`);
  await notFoundPage(helper.page);
  const api = await helper.context.request.get(`${BASE}/api/admin/people`, { headers: { Authorization: `Bearer ${helper.token}` } });
  if (api.status() !== 404) throw new Error(`API answered ${api.status()}`);
  await helper.context.close();
});

await step("the owner removes the admin (after a confirmation); they lose access at once", async () => {
  await page.goto(`${BASE}/admin/people`);
  await page.getByRole("button", { name: "Remove" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Remove" }).click();
  await page.getByText("No admins yet").waitFor();
  await page.getByText(`${OWNER} removed ${HELPER} as admin`).first().waitFor();
  const helper = await signedIn(HELPER);
  await helper.page.goto(`${BASE}/admin`);
  await notFoundPage(helper.page);
  await helper.context.close();
});

await step("anyone else: no Admin in the menu, the 404 page, and the refusal is in the history", async () => {
  const other = await signedIn(`web-role-${Date.now()}@test.local`, "Plain User");
  await other.page.goto(`${BASE}/home`);
  await other.page.getByRole("navigation", { name: "Main" }).waitFor();
  await other.page.waitForTimeout(1500);
  if (await adminLink(other.page).count()) throw new Error("a plain user sees Admin");
  await other.page.goto(`${BASE}/admin`);
  await notFoundPage(other.page);
  const api = await other.context.request.get(`${BASE}/api/admin/errors`, { headers: { Authorization: `Bearer ${other.token}` } });
  if (api.status() !== 404) throw new Error(`API answered ${api.status()}`);
  await page.goto(`${BASE}/admin/people`);
  await page.getByText(/was refused at GET \/api\/admin\/errors/).first().waitFor();
  await other.context.request.post(`${BASE}/api/account/deletion`, { headers: { Authorization: `Bearer ${other.token}` }, data: { password: PASSWORD } });
  await other.context.close();
});

await browser.close();
console.log(failed ? `\n${failed} FAILED` : "\nALL PASSED");
process.exit(failed ? 1 : 0);
