// Checks the mockup: nothing sideways or cut off at five widths, contrast, headings, alt text, links.
//   node docs/design/website/check.mjs      (OUT=<folder> also saves pictures)
import { chromium } from "playwright";
import { inspect } from "../../../e2e/inspect.mjs";

const OUT = process.env.OUT;
const URL_ = process.env.URL_ ?? new URL("index.html", import.meta.url).href;
let failed = 0;
const check = (name, ok, info = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `  → ${info}`}`);
};
const browser = await chromium.launch();
const errors = [];

// Text against the nearest solid background behind it
const contrast = () => {
  const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const rgb = (colour) => {
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = colour;
    canvas.fillRect(0, 0, 1, 1);
    return [...canvas.getImageData(0, 0, 1, 1).data];
  };
  const light = ([r, g, b]) => [r, g, b].map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const low = [];
  for (const el of document.querySelectorAll("body *")) {
    if (!el.checkVisibility() || ![...el.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim())) continue;
    let back = el;
    while (back && rgb(getComputedStyle(back).backgroundColor)[3] < 255) back = back.parentElement;
    const [a, b] = [light(rgb(getComputedStyle(el).color)), light(rgb(getComputedStyle(back ?? document.body).backgroundColor))];
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    if (ratio < 4.5) low.push(`${ratio.toFixed(2)} "${el.textContent.trim().slice(0, 30)}"`);
  }
  return [...new Set(low)];
};

const walk = async (look) => {
  const context = await browser.newContext({ colorScheme: look });
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("requestfailed", (request) => errors.push(`failed: ${request.url()}`));
  for (const name of ["home", "schedule-scanner"]) {
    await page.goto(`${URL_}#${name}`);
    for (const width of [320, 375, 768, 1280, 1920]) {
      await page.setViewportSize({ width, height: width < 700 ? 780 : 900 });
      // Pictures below the fold load when reached
      await page.evaluate(async () => {
        const shown = [...document.images].filter((image) => image.checkVisibility());
        shown.forEach((image) => (image.loading = "eager"));
        await Promise.all(shown.map((image) => image.decode()));
      });
      const found = await page.evaluate(inspect);
      check(`${name} ${look} ${width}px: nothing sideways or cut off`, found.length === 0, found.join(" | "));
      if (OUT) await page.screenshot({ path: `${OUT}/site-${name}-${look}-${width}.png`, fullPage: true });
    }
    const low = await page.evaluate(contrast);
    check(`${name} ${look}: all text 4.5:1 or better`, low.length === 0, low.join(" | "));
    const facts = await page.evaluate(() => ({
      h1: [...document.querySelectorAll("h1")].filter((el) => el.checkVisibility()).length,
      alt: [...document.images].filter((image) => !image.alt).length,
      small: [...document.querySelectorAll("a, button, summary")].filter((el) => el.checkVisibility() && el.getBoundingClientRect().height < 44).map((el) => el.textContent.trim()),
    }));
    check(`${name} ${look}: one H1, alt text everywhere, targets 44px`, facts.h1 === 1 && facts.alt === 0 && facts.small.length === 0, JSON.stringify(facts));
  }
  await context.close();
};
await Promise.all(["light", "dark"].map(walk));

const page = await browser.newPage({ viewport: { width: 375, height: 780 } });
await page.goto(URL_);
await page.getByRole("link", { name: "See how scanning works" }).click();
// The page changes just after the click: wait for the result, and fail if it never comes
const becomes = (test) => page.waitForFunction(test, null, { timeout: 3000 }).then(() => true, () => false);
check("the scanning link opens the feature page at its top", await becomes(() => !document.getElementById("schedule-scanner").hidden && scrollY === 0));
await page.locator(".menu summary").click();
if (OUT) await page.screenshot({ path: `${OUT}/site-menu.png` });
await page.locator(".menu a", { hasText: "FAQ" }).click();
check("the phone menu's FAQ goes home, to the questions, and closes", await becomes(() => !document.getElementById("home").hidden && Math.abs(document.getElementById("faq").getBoundingClientRect().top - 88) < 60 && !document.querySelector(".menu").open));
await page.getByRole("link", { name: "Log in" }).click();
check("an unbuilt link says so", await page.getByText("“Log in” isn’t in this mockup.").isVisible());
await page.getByRole("button", { name: "Dark" }).click();
check("the look switch", (await page.evaluate(() => getComputedStyle(document.body).backgroundColor)) === "rgb(27, 26, 23)");
await page.keyboard.press("Tab");
check("keyboard focus shows", (await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle)) === "solid");

// Flesch-Kincaid grade, a rough count of syllables; the aim is 5 to 7
for (const name of ["home", "schedule-scanner"]) {
  const grade = await page.evaluate((id) => {
    const text = [...document.querySelectorAll(`#${id} :is(h1, h2, h3, p, li:not(:has(p)), summary)`)].map((el) => el.textContent.trim().replace(/([^.?!])$/, "$1."));
    const words = text.join(" ").match(/[a-z’'-]+/gi);
    const sentences = text.join(" ").match(/[.?!]+(\s|$)/g).length;
    const syllables = words.reduce((sum, word) => sum + Math.max(1, (word.toLowerCase().replace(/e$/, "").match(/[aeiouy]+/g) ?? []).length), 0);
    return 0.39 * (words.length / sentences) + 11.8 * (syllables / words.length) - 15.59;
  }, name);
  check(`${name}: reading grade ${grade.toFixed(1)} (7 at most)`, grade <= 7);
}
check("no errors, every file loads", errors.length === 0, errors.join(" | "));
await browser.close();
console.log(failed ? `${failed} failed` : "All mockup checks passed");
process.exit(failed ? 1 : 0);
