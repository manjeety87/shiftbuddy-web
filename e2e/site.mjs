// The public website: every page opens without the backend, the app keeps its own rules, and
// search engines are told the right thing.
//   node e2e/site.mjs   (a build and server with MARKETING_OPEN=true, as scripts/verify.sh does)
//   SHOTS=some/folder   also saves each page on a phone and a desktop, light and dark
import { chromium } from "playwright";
import { redirectFor } from "../src/lib/routeAccess.ts";
import { metadataFor, organizationMarkup, robotsOf, SITE_PAGES, sitemapOf, siteState } from "../src/lib/site.ts";

const BASE = process.env.BASE_URL ?? "http://localhost:3210";
const SHOTS = process.env.SHOTS;
let failed = 0;
const step = async (name, work) => {
  try {
    await work();
    console.log(`PASS  ${name}`);
  } catch (error) {
    failed++;
    console.log(`FAIL  ${name}  → ${String(error.message).split("\n").slice(0, 4).join(" ")}`);
  }
};
const same = (got, wanted, what = "") => {
  if (JSON.stringify(got) !== JSON.stringify(wanted)) throw new Error(`${what} got ${JSON.stringify(got)}, wanted ${JSON.stringify(wanted)}`);
};
const PATHS = SITE_PAGES.map((page) => page.path);

// ── The rules themselves, with the website open and closed ──────────────────
await step("who gets which page, with the website open and closed", () => {
  const to = (pathname, isSignedIn, siteOpen) => redirectFor({ pathname, isSignedIn, siteOpen });
  for (const path of [...PATHS, "/features/schedule-scanner"]) {
    same(to(path, false, true), null, `open, signed out, ${path}:`);
    same(to(path, true, true), path === "/" ? "/home" : null, `open, signed in, ${path}:`);
    same(to(path, false, false), "/login", `closed, signed out, ${path}:`);
    same(to(path, true, false), "/home", `closed, signed in, ${path}:`);
  }
  for (const siteOpen of [true, false]) {
    for (const path of ["/home", "/shifts", "/admin/errors", "/no-such-page", "/featuresque", "/teamsters"]) {
      same(to(path, false, siteOpen), "/login", `signed out, ${path}:`);
      same(to(path, true, siteOpen), null, `signed in, ${path}:`);
    }
    for (const path of ["/login", "/register", "/forgot-password"]) {
      same(to(path, false, siteOpen), null, `signed out, ${path}:`);
      same(to(path, true, siteOpen), "/home", `signed in, ${path}:`);
    }
  }
});

await step("search engines: only finished pages, and only with a domain and the website open", () => {
  const URL_ = "https://example.test";
  const live = siteState({ MARKETING_OPEN: "true", NEXT_PUBLIC_SITE_URL: `${URL_}/` });
  same(live, { open: true, url: URL_, indexable: true });
  const others = [{}, { MARKETING_OPEN: "true" }, { NEXT_PUBLIC_SITE_URL: URL_ }, { MARKETING_OPEN: "false", NEXT_PUBLIC_SITE_URL: URL_ }].map(siteState);
  const pages = [{ path: "/", title: "Home", description: "d", ready: "2026-12-20" }, { path: "/pricing", title: "Pricing", description: "d" }];
  same(sitemapOf(pages, live), [{ url: `${URL_}/`, lastModified: "2026-12-20" }]);
  same(robotsOf(live).sitemap, `${URL_}/sitemap.xml`);
  for (const state of others) {
    same(state.indexable, false);
    same(sitemapOf(pages, state), []);
    same(robotsOf(state).sitemap, undefined);
  }
  same(metadataFor(pages[0], live).alternates, { canonical: `${URL_}/` });
  same(metadataFor(pages[0], live).robots, undefined);
  same(metadataFor(pages[1], live).robots, { index: false, follow: true });
  same(metadataFor(pages[0], others[1]).alternates, undefined);
  same(organizationMarkup(live)["@graph"].map((part) => part["@type"]), ["Organization", "WebSite"]);
  same(organizationMarkup(others[1]), null);
});

// ── The built site ──────────────────────────────────────────────────────────
const browser = await chromium.launch();

await step("the website is open on this server (MARKETING_OPEN=true)", async () => {
  const response = await fetch(`${BASE}/`, { redirect: "manual" });
  same(response.status, 200);
});

const titles = new Set();
for (const colorScheme of ["light", "dark"]) {
  const context = await browser.newContext({ colorScheme });
  const page = await context.newPage();
  const calls = [];
  const problems = [];
  // Nothing may reach the backend; a call that tries is noted and refused
  await page.route("**/api/**", (route) => (calls.push(route.request().url()), route.abort()));
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
  for (const path of PATHS) {
    await step(`${path} in ${colorScheme}: opens with no backend call, one heading, its own title, fits every width`, async () => {
      calls.length = problems.length = 0;
      await page.setViewportSize({ width: 1280, height: 860 });
      await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
      same(new URL(page.url()).pathname, path);
      same(await page.locator("h1").count(), 1, "headings:");
      same(await page.evaluate(() => [document.documentElement.lang, document.documentElement.dataset.mode]), ["en-CA", colorScheme]);
      same(await page.locator('meta[name="description"]').count(), 1, "descriptions:");
      if (colorScheme === "light") {
        const title = await page.title();
        if (titles.has(title)) throw new Error(`the title "${title}" is used twice`);
        titles.add(title);
      }
      for (const width of [320, 375, 768, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (over > 0) throw new Error(`${over}px too wide at ${width}`);
        if (SHOTS && (width === 375 || width === 1280)) await page.screenshot({ path: `${SHOTS}/site-${path.slice(1) || "home"}-${width}-${colorScheme}.png`, fullPage: true });
      }
      same(calls, [], "backend calls:");
      same(problems, [], "errors:");
    });
  }
  await context.close();
}

await step("the website ignores a theme picked in the app", async () => {
  const context = await browser.newContext({ colorScheme: "light" });
  await context.addInitScript(() => {
    localStorage.setItem("shiftbuddy.theme", "lavenderDusk");
    localStorage.setItem("shiftbuddy.mode", "dark");
  });
  const page = await context.newPage();
  await page.goto(BASE);
  same(await page.evaluate(() => ({ ...document.documentElement.dataset })), { theme: "sunsamaFocus", mode: "light" });
  await page.goto(`${BASE}/login`);
  same(await page.evaluate(() => ({ ...document.documentElement.dataset })), { theme: "lavenderDusk", mode: "dark" });
  await context.close();
});

await step("a phone's menu opens, goes to a page and closes; Get started opens sign-up", async () => {
  const context = await browser.newContext({ viewport: { width: 375, height: 800 }, hasTouch: true });
  const page = await context.newPage();
  await page.goto(BASE);
  await page.getByRole("button", { name: "Menu" }).tap();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/site-menu.png` });
  await page.locator("#site-menu").getByRole("link", { name: "Pricing" }).tap();
  await page.waitForURL("**/pricing");
  await page.locator("#site-menu").waitFor({ state: "hidden" });
  await page.getByRole("link", { name: "Get started" }).tap();
  await page.waitForURL("**/register");
  await page.getByLabel("Email").waitFor();
  await context.close();
});

const get = (path, signedIn = false) => fetch(`${BASE}${path}`, { redirect: "manual", headers: signedIn ? { cookie: "sb_signed_in=1" } : {} });
const landsOn = (response) => new URL(response.headers.get("location"), BASE).pathname;

await step("the app keeps its rules: signed out goes to log in, signed in skips the home page", async () => {
  for (const path of ["/home", "/settings", "/no-such-page"]) same(landsOn(await get(path)), "/login", path);
  same(landsOn(await get("/", true)), "/home");
  same((await get("/pricing", true)).status, 200);
});

await step("an address that leads nowhere is a real 404", async () => {
  same((await get("/no-such-page", true)).status, 404);
  same((await get("/features/no-such-page")).status, 404);
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.route("**/api/errors", (route) => route.fulfill({ status: 204 })); // it would be kept as a broken link
  await page.goto(`${BASE}/features/no-such-page`);
  await page.getByRole("heading", { name: "This page doesn’t exist" }).waitFor();
  await page.getByRole("link", { name: "Back to Home" }).click();
  await page.waitForURL(`${BASE}/`);
  await page.getByRole("heading", { level: 1, name: /Every shift/ }).waitFor();
  await context.close();
});

await step("search engines are kept out of the app, and of the whole site until it has a domain", async () => {
  for (const [path, signedIn] of [["/login"], ["/register"], ["/forgot-password"], ["/home", true], ["/settings", true]]) {
    const html = await (await get(path, signedIn)).text();
    if (!/<meta name="robots" content="noindex, nofollow"/.test(html)) throw new Error(`${path} has no noindex`);
  }
  same((await get("/")).headers.get("x-robots-tag"), "noindex");
  const robots = await get("/robots.txt");
  same([robots.status, (await robots.text()).trim()], [200, "User-Agent: *\nAllow: /\nDisallow: /api/"]);
  const sitemap = await get("/sitemap.xml");
  same(sitemap.status, 200);
  const xml = await sitemap.text();
  if (!xml.includes("<urlset") || xml.includes("<loc>")) throw new Error(xml.slice(0, 200));
});

await browser.close();
console.log(failed ? `\n${failed} failed` : "\nAll passed");
process.exit(failed ? 1 : 0);
