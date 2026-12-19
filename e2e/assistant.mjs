// The assistant, end to end: speaking (a stand-in microphone and recorder — a test
// browser has no voice — and scripted transcriptions), the card and a spoken yes, Undo,
// the one-time "remember our chats?", opening places and a shift's panel, typing, the
// Save button, a phone, and a browser that can't record.
//   node e2e/assistant.mjs            (expects the site on http://localhost:3210)
// What Gemini would answer is scripted, so the check doesn't depend on a free quota;
// a plain spoken "haan" still goes to the real backend (it needs no model), and so do
// saving, Undo and the shifts. AI_LIVE=1 sends everything to the real Gemini instead.
// One @test.local account, deleted after.
import { chromium } from "playwright";
import { hideDevBadge } from "./devBadge.mjs";

const BASE = process.env.BASE_URL ?? "http://localhost:3210";
const SHOTS = process.env.SHOTS;
const email = `web-ai-${Date.now()}@test.local`;
const REPLY_MS = 45000;
const LIVE = process.env.AI_LIVE === "1";

let failed = 0;
const check = (name, ok, info = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok || !info ? "" : `  → ${info}`}`);
};

// Speech in, speech out: a microphone that goes loud while the test "speaks" (so the
// recorder hears speech, then the pause that ends it), a recorder that hands over a
// short silent WAV, and a voice that records what it was asked to read. The words come
// from /assistant/transcribe, scripted below. Everything else (the page, the backend) is real.
const fakeVoice = () => {
  window.__speaking = false;
  AnalyserNode.prototype.getFloatTimeDomainData = function (samples) {
    const level = window.__speaking ? 0.3 : 0.0005;
    for (let index = 0; index < samples.length; index++) samples[index] = index % 2 ? level : -level;
  };
  const silentWav = () => {
    const samples = 8000;
    const view = new DataView(new ArrayBuffer(44 + samples * 2));
    const text = (offset, value) => [...value].forEach((char, index) => view.setUint8(offset + index, char.charCodeAt(0)));
    text(0, "RIFF");
    view.setUint32(4, 36 + samples * 2, true);
    text(8, "WAVE");
    text(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, 16000, true);
    view.setUint32(28, 32000, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    text(36, "data");
    view.setUint32(40, samples * 2, true);
    return view;
  };
  window.MediaRecorder = class {
    constructor() {
      this.state = "inactive";
      this.mimeType = "audio/wav";
    }
    start() {
      this.state = "recording";
      window.__recorder = this;
      window.__listening = true;
    }
    stop() {
      this.state = "inactive";
      if (window.__recorder === this) window.__listening = false;
      setTimeout(() => {
        this.ondataavailable?.({ data: new Blob([silentWav()], { type: "audio/wav" }) });
        this.onstop?.();
      }, 0);
    }
  };
  // Loud for a moment, then quiet: the recorder sends it after the pause
  window.__speak = () => {
    window.__speaking = true;
    setTimeout(() => (window.__speaking = false), 700);
  };
  window.__spoken = [];
  Object.defineProperty(window, "speechSynthesis", {
    value: {
      // A slow voice (__slowVoice) keeps reading long enough to be stopped; cancel ends what is being read
      speak: (utterance) => {
        window.__spoken.push(utterance.text);
        window.__reading = utterance;
        setTimeout(() => {
          if (window.__reading !== utterance) return;
          window.__reading = null;
          utterance.onend?.();
        }, window.__slowVoice ? 3000 : 80);
      },
      // __dropEnd: like a Chrome that never reports the end of what it was reading
      cancel: () => {
        const reading = window.__reading;
        window.__reading = null;
        if (!window.__dropEnd) reading?.onend?.();
      },
      getVoices: () => [],
    },
  });
  window.SpeechSynthesisUtterance = class {
    constructor(text) {
      this.text = text;
    }
  };
};

/** What /assistant/transcribe "heard", in the order the test says it */
const heard = [];
const scriptHearing = (target) =>
  target.route("**/api/assistant/transcribe", (route) => route.fulfill({ json: { statusCode: 200, success: true, message: "Heard", data: { heard: heard.shift() ?? "" } } }));

const browser = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const problems = [];
const watch = (page) => {
  page.setDefaultTimeout(20000);
  page.on("console", (message) => message.type() === "error" && !/status of (401|409|422|429|503)|net::ERR_FAILED/.test(message.text()) && problems.push(`console: ${message.text()}`));
  page.on("pageerror", (error) => /accounts\.google\.com\/gsi\/|\/_\/gsi\/_\/js\//.test(error.stack ?? "") || problems.push(`page error: ${error.message} @ ${page.url()} :: ${(error.stack ?? "").split("\n").slice(0, 5).join(" <- ")}`));
  // The scripted 503 ("fail please") is the test's own
  page.on("response", (response) => response.status() >= 500 && (LIVE || !response.url().endsWith("/assistant/messages")) && problems.push(`server error: ${response.status()} ${response.request().method()} ${new URL(response.url()).pathname}`));
};

const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, permissions: ["microphone"] });

await hideDevBadge(context);
await context.addInitScript(fakeVoice);
await scriptHearing(context);
const page = await context.newPage();
watch(page);

const panel = () => page.getByRole("region", { name: "Ask Buddy" });
const shot = async (name, target = page) => SHOTS && target.screenshot({ path: `${SHOTS}/${name}.png` });
/** Says something once the assistant is listening, and waits for the answer to arrive */
const say = async (text, target = page) => {
  // One request per tap: the mic is tapped for each thing said (the last Talk: over a shift's panel it's the pill's)
  if (!(await target.evaluate(() => window.__listening))) await target.getByRole("region", { name: "Ask Buddy" }).getByRole("button", { name: "Talk" }).last().click();
  await target.waitForFunction(() => window.__listening === true, null, { timeout: REPLY_MS });
  const before = await target.evaluate(() => window.__spoken.length);
  heard.push(text);
  await target.evaluate(() => window.__speak());
  await target.waitForFunction((count) => window.__spoken.length > count, before, { timeout: REPLY_MS });
  return target.evaluate(() => window.__spoken.at(-1));
};

const step = async (name, work) => {
  try {
    await work();
    check(name, true);
  } catch (error) {
    check(name, false, String(error.message).split("\n").slice(0, 3).join(" "));
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/ai-failed-${failed}.png` }).catch(() => undefined);
  }
};

let token;
const api = async (method, path, data) => {
  const response = await context.request[method](`${BASE}/api${path}`, { data, headers: { "X-Auth-Transport": "cookie", ...(token && { Authorization: `Bearer ${token}` }) } });
  const body = await response.json();
  if (!response.ok()) throw new Error(`${method} ${path} → ${response.status()} ${body?.message}`);
  return body.data;
};
// Each browser signs in on its own: sharing one refresh cookie would trip token-reuse detection
const signIn = (target) => target.request.post(`${BASE}/api/auth/login`, { data: { email, password: "Testing123" }, headers: { "X-Auth-Transport": "cookie" } });
const dayAt = (offset, hour) => {
  const day = new Date();
  day.setDate(day.getDate() + offset);
  day.setHours(hour, 0, 0, 0);
  return day.toISOString();
};

try {
  token = (await api("post", "/auth/register", { name: "Voice Tester", email, password: "Testing123" })).accessToken;
  await api("patch", "/auth/profile", { features: { timesheet: true } });
  const boathouse = await api("post", "/jobs", { title: "Key Holder", companyName: "Boathouse", hourlyRate: 19 });
  await api("post", "/jobs", { title: "Barista", companyName: "Corner Cafe" });
  const later = await api("post", "/shifts", { jobId: boathouse.id, startTime: dayAt(3, 9), endTime: dayAt(3, 17) });
  const weekday = new Date(later.startTime).toLocaleDateString("en-US", { weekday: "long" });
  // Gemini's side of the conversation, for the requests that need it
  const badge = { jobName: "Boathouse", role: "Key Holder", color: boathouse.color };
  const card = (startTime, endTime) => ({ type: "addShifts", shifts: [{ jobId: boathouse.id, startTime, endTime, notes: null }], allowOverlap: false, preview: { shifts: [{ ...badge, startTime, endTime, notes: null }], overlaps: [] } });
  const turn = (reply, extra = {}) => ({ reply, pending: null, actions: [], saved: null, ...extra });
  const script = [
    ["kal meri boathouse", turn("Kal Boathouse mein 9 se 5 ki shift, add kar doon?", { pending: card(dayAt(1, 9), dayAt(1, 17)) })],
    ["show me the calendar", turn("Opening your calendar.", { actions: [{ type: "openPage", page: "calendar" }] })],
    ["please show my shift on", turn("Here is your Boathouse shift.", { actions: [{ type: "openShift", shiftId: later.id }] })],
    ["close it", turn("Closed.", { actions: [{ type: "closePanels" }] })],
    ["add a boathouse shift next friday", turn("Boathouse, 8 to 2. Should I add it?", { pending: card(dayAt(10, 8), dayAt(10, 14)) })],
    ["is now 2 to 10", turn("Should I change it to 2 to 10?", { pending: { type: "editShift", shiftId: later.id, jobId: boathouse.id, startTime: dayAt(3, 14), endTime: dayAt(3, 22), allowOverlap: false, preview: { before: { ...badge, startTime: later.startTime, endTime: later.endTime }, after: { ...badge, startTime: dayAt(3, 14), endTime: dayAt(3, 22) }, overlaps: [] } } })],
    ["i don't have a shift", turn("Should I take it off your schedule?", { pending: { type: "removeShifts", shiftIds: [later.id], preview: { shifts: [{ ...badge, startTime: later.startTime, endTime: later.endTime, missed: false }] } } })],
    ["add a boathouse shift on the weekend", turn("Boathouse, 10 to 12. Should I add it?", { pending: card(dayAt(12, 10), dayAt(12, 12)) })],
    ["when is my next shift", turn(`Your next shift is at Boathouse on ${weekday}, 9 to 5.`)],
    ["share my schedule with", turn("Share your schedule with viewer.e2e@test.local for a week?", { pending: { type: "shareSchedule", email: "viewer.e2e@test.local", duration: "week", preview: { email: "viewer.e2e@test.local", name: null, until: dayAt(7, 12), already: false } } })],
  ];
  const scriptGemini = async (target) => {
    if (LIVE) return;
    await target.route("**/api/assistant/messages", async (route) => {
      const { message } = route.request().postDataJSON();
      const said = message.toLowerCase();
      if (said.includes("fail please")) return route.fulfill({ status: 503, json: { success: false, message: "Buddy is busy right now — try again in a moment" } });
      const match = script.find(([words]) => said.includes(words));
      if (!match) return route.continue();
      await new Promise((resolve) => setTimeout(resolve, 300)); // a model takes a moment
      return route.fulfill({ json: { statusCode: 200, success: true, message: "Assistant replied", data: match[1] } });
    });
  };
  await scriptGemini(context);
  // The welcome slides would sit over everything on a new account
  await page.addInitScript(() => localStorage.setItem("shiftbuddy.welcomeSeen", "yes"));

  await step("Ctrl J opens the assistant ready to type, the mic off, with examples to start from", async () => {
    await page.goto(`${BASE}/home`);
    await page.getByRole("heading", { name: /Good (morning|afternoon|evening)/ }).waitFor();
    await page.keyboard.press("Control+j");
    await panel().waitFor();
    await panel().getByText("Tap the mic and talk, or type.").waitFor();
    await page.waitForTimeout(1000); // the mic opens asynchronously: give it the time it would take
    if (await page.evaluate(() => window.__listening)) throw new Error("listening as it opened");
    await page.waitForFunction(() => document.activeElement?.id === "assistant-input");
    await panel().getByRole("button", { name: "Kal 9 se 5 ki shift hai" }).waitFor();
    await panel().locator('[data-buddy="wave"]').waitFor();
    await panel().getByText("Hi, I’m Buddy.").waitFor();
    await page.waitForTimeout(400);
    await shot("ai1-open");
  });

  await step("Hinglish: a shift said out loud comes back as a card, and nothing is saved yet", async () => {
    const reply = await say("kal meri Boathouse mein 9 se 5 ki shift hai");
    if (!/kal|shift|confirm|add/i.test(reply)) throw new Error(`reply: ${reply}`);
    await panel().getByRole("region", { name: "New shift" }).waitFor();
    await panel().getByRole("button", { name: "Add shift" }).waitFor();
    const shifts = await api("get", "/shifts");
    if (shifts.length !== 1) throw new Error(`${shifts.length} shifts before the yes`);
    await shot("ai2-card");
  });

  await step("a spoken “haan sahi hai add kardo” saves it, the card goes, Undo is offered", async () => {
    // Shown in Roman letters, the way it was said; read aloud from Devanagari by a Hindi voice
    const reply = await say("haan sahi hai add kardo");
    if (!/हो गया/.test(reply)) throw new Error(`read aloud: ${reply}`);
    await panel().getByText(/Ho gaya, shift add kar di/i).waitFor();
    await panel().getByRole("region", { name: "New shift" }).waitFor({ state: "detached" });
    await panel().getByRole("button", { name: "Undo" }).waitFor();
    if ((await api("get", "/shifts")).length !== 2) throw new Error("the shift was not saved");
    await shot("ai3-saved");
  });

  await step("after a spoken reply the mic is off until Talk is tapped again", async () => {
    await page.waitForTimeout(500);
    if (await page.evaluate(() => window.__listening)) throw new Error("listening again by itself");
    await panel().getByRole("button", { name: "Talk" }).waitFor();
  });

  await step("Undo takes the shift back out", async () => {
    await panel().getByRole("button", { name: "Undo" }).click();
    await panel().getByText("Undone").waitFor();
    if ((await api("get", "/shifts")).length !== 1) throw new Error("the shift is still there");
  });

  await step("asked once whether to remember chats; Remember keeps this conversation on the account", async () => {
    const question = panel().getByRole("group", { name: "Remember our chats?" });
    await question.waitFor();
    await shot("ai-remember");
    await question.getByRole("button", { name: "Remember" }).click();
    await question.waitFor({ state: "detached" });
    for (const started = Date.now(); ; ) {
      const memory = await api("get", "/assistant/memory");
      if (memory.remember && memory.messages.length >= 3) break;
      if (Date.now() - started > 10000) throw new Error(`kept ${memory.messages.length} lines, remember ${memory.remember}`);
      await page.waitForTimeout(300);
    }
  });

  await step("“show me the calendar” goes to Calendar", async () => {
    await say("can you show me the calendar please");
    await page.waitForURL(/\/calendar/);
  });

  await step(`“show my ${weekday} shift” opens that shift’s panel; the assistant shrinks to a pill`, async () => {
    await say(`please show my shift on ${weekday}`);
    const sheet = page.locator("dialog[open]").last();
    await sheet.getByRole("heading", { name: /Shift|Boathouse/ }).first().waitFor();
    const pill = sheet.getByRole("region", { name: "Ask Buddy" });
    await pill.waitFor();
    await pill.getByRole("button", { name: "Talk" }).waitFor();
    await page.waitForTimeout(400);
    await shot("ai4-shift-open");
    // Above the panel's dimmed backdrop, so it can be used
    await pill.getByRole("button", { name: "Open Buddy" }).click();
    await sheet.getByRole("region", { name: "Ask Buddy" }).getByText("Undone").waitFor(); // the whole conversation, still there
    await shot("ai5-expanded-over-shift");
  });

  await step("“close it” closes the shift’s panel", async () => {
    await say("close it");
    await page.waitForFunction(() => !document.querySelector("dialog[open]"));
    await panel().waitFor();
  });

  await step("typing gets a reply in the chat only, never spoken; Save on a typed card is silent", async () => {
    await panel().getByText("Tap the mic and talk, or type.").waitFor();
    const before = await page.evaluate(() => window.__spoken.length);
    await panel().getByLabel("Message").fill("add a Boathouse shift next Friday 8 to 2");
    await panel().getByLabel("Message").press("Enter");
    await panel().getByRole("button", { name: "Add shift" }).click({ timeout: REPLY_MS });
    await panel().getByText("Shift added.").waitFor();
    await page.waitForTimeout(500);
    if ((await page.evaluate(() => window.__spoken.length)) !== before) throw new Error(`spoken: ${await page.evaluate(() => window.__spoken.at(-1))}`);
    if ((await api("get", "/shifts")).length !== 2) throw new Error("the Save button did not save");
  });

  await step("typing while the mic is open stops listening and the reply is not spoken", async () => {
    await panel().getByRole("button", { name: "Talk" }).click();
    await page.waitForFunction(() => window.__listening === true);
    const before = await page.evaluate(() => window.__spoken.length);
    await panel().getByLabel("Message").fill("when is my next shift");
    await panel().getByLabel("Message").press("Enter");
    await panel().getByText(/Your next shift is at Boathouse/).waitFor({ timeout: REPLY_MS });
    await page.waitForTimeout(500);
    if (await page.evaluate(() => window.__listening)) throw new Error("still listening");
    if ((await page.evaluate(() => window.__spoken.length)) !== before) throw new Error("the typed reply was spoken");
  });

  // An earlier "Undone" is already on screen, so wait for one more
  const undoLatest = async () => {
    const undone = () => panel().getByText("Undone", { exact: true }).count();
    const before = await undone();
    await panel().getByRole("button", { name: "Undo" }).last().click();
    for (const started = Date.now(); (await undone()) <= before; ) {
      if (Date.now() - started > 10000) throw new Error("Undo didn’t finish");
      await page.waitForTimeout(100);
    }
  };

  await step("a new time for a shift you have is a change card: Change shift saves it, Undo puts the old time back", async () => {
    await panel().getByLabel("Message").fill(`my ${weekday} shift is now 2 to 10`);
    await panel().getByLabel("Message").press("Enter");
    await panel().getByRole("region", { name: "Change shift" }).waitFor({ timeout: REPLY_MS });
    await shot("ai-edit-card");
    await panel().getByRole("button", { name: "Change shift" }).click();
    await panel().getByText("Shift changed.").waitFor();
    const changed = (await api("get", "/shifts")).find((shift) => shift.id === later.id);
    if (changed?.startTime !== dayAt(3, 14)) throw new Error(`start is ${changed?.startTime}`);
    await undoLatest();
    if ((await api("get", "/shifts")).find((shift) => shift.id === later.id)?.startTime !== later.startTime) throw new Error("the old time is not back");
  });

  await step("“I don't have a shift that day” is a remove card; Undo brings the shift back", async () => {
    await panel().getByLabel("Message").fill(`I don't have a shift on ${weekday}`);
    await panel().getByLabel("Message").press("Enter");
    await panel().getByRole("region", { name: "Remove from schedule" }).waitFor({ timeout: REPLY_MS });
    await panel().getByRole("button", { name: "Remove shift" }).click();
    await panel().getByText("Shift removed.").waitFor();
    if ((await api("get", "/shifts")).some((shift) => shift.id === later.id)) throw new Error("still there");
    await undoLatest();
    if (!(await api("get", "/shifts")).some((shift) => shift.startTime === later.startTime)) throw new Error("not back");
  });

  await step("Save on a card from a spoken request is spoken", async () => {
    await say("add a boathouse shift on the weekend");
    const before = await page.evaluate(() => window.__spoken.length);
    await panel().getByRole("button", { name: "Add shift" }).click();
    await panel().getByText("Shift added.").waitFor();
    await page.waitForFunction((count) => window.__spoken.length > count, before, { timeout: REPLY_MS });
    const last = await page.evaluate(() => window.__spoken.at(-1));
    if (last !== "Shift added.") throw new Error(`spoken: ${last}`);
    await undoLatest();
  });

  await step("Buddy's face follows the conversation: thinking, then celebrating what was added, then calm", async () => {
    const face = (mood) => panel().locator(`header [data-buddy="${mood}"]`);
    await panel().getByLabel("Message").fill("add a Boathouse shift on the weekend");
    await panel().getByLabel("Message").press("Enter");
    await face("think").waitFor();
    await panel().getByRole("button", { name: "Add shift" }).click({ timeout: REPLY_MS });
    await face("celebrate").waitFor();
    await shot("ai-buddy-celebrates");
    await face("idle").waitFor();
    await undoLatest();
  });

  await step("a Save whose answer is lost, pressed again: one shift, not two", async () => {
    const before = (await api("get", "/shifts")).length;
    await panel().getByLabel("Message").fill("add a Boathouse shift on the weekend");
    await panel().getByLabel("Message").press("Enter");
    const add = panel().getByRole("button", { name: "Add shift" });
    await add.waitFor({ timeout: REPLY_MS });
    await page.route("**/api/assistant/confirm", async (route) => {
      await route.fetch();
      await route.abort();
    }, { times: 1 });
    await add.click();
    await panel().getByText(/Couldn’t reach ShiftBuddy/).waitFor();
    await panel().locator('header [data-buddy="worried"]').waitFor();
    await add.click();
    await add.waitFor({ state: "detached", timeout: REPLY_MS });
    const after = (await api("get", "/shifts")).length;
    if (after !== before + 1) throw new Error(`${after - before} shifts added`);
    await undoLatest();
  });

  await step("no global voice switch and no language switch", async () => {
    if (await panel().getByRole("button", { name: /Read replies aloud|Stop reading replies aloud/ }).count()) throw new Error("the global voice switch is still there");
    if (await panel().getByRole("radio", { name: "हिन्दी" }).count()) throw new Error("a language switch is back");
  });

  const readAloud = () => panel().getByRole("button", { name: "Read aloud" });
  const stopReading = () => panel().getByRole("button", { name: "Stop reading" });
  const spokenCount = () => page.evaluate(() => window.__spoken.length);
  const slowVoice = (on) => page.evaluate((value) => (window.__slowVoice = value), on);

  await step("a reply's speaker reads it, and becomes Stop while it reads", async () => {
    await slowVoice(true);
    const before = await spokenCount();
    await readAloud().last().click();
    await page.waitForFunction((count) => window.__spoken.length === count + 1, before);
    const last = await page.evaluate(() => window.__spoken.at(-1));
    if (last !== "Shift added.") throw new Error(`read: ${last}`);
    await stopReading().waitFor();
    await stopReading().click();
    await stopReading().waitFor({ state: "detached" });
    await slowVoice(false);
  });

  await step("the speaker is a 44px touch target", async () => {
    const box = await readAloud().last().boundingBox();
    if (box.width < 32 || box.height < 32) throw new Error(`visible button ${box.width}×${box.height}`);
    // The touch area reaches 6px past the circle on every side: 32 + 12 = 44
    const hit = await page.evaluate(({ x, y }) => !!document.elementFromPoint(x, y)?.closest('button[aria-label="Read aloud"]'), { x: box.x + box.width + 5, y: box.y + box.height / 2 });
    if (!hit) throw new Error("a tap 5px outside the circle missed the button");
  });

  await step("a second speaker stops the first and reads its own", async () => {
    await slowVoice(true);
    const before = await spokenCount();
    await readAloud().nth(0).click();
    await stopReading().waitFor();
    await readAloud().nth(0).click(); // the first is now Stop reading, so this is the second reply's speaker
    await page.waitForFunction((count) => window.__spoken.length === count + 2, before);
    if ((await stopReading().count()) !== 1) throw new Error(`${await stopReading().count()} Stop reading buttons`);
    await stopReading().click();
    await stopReading().waitFor({ state: "detached" });
    await slowVoice(false);
  });

  await step("a Hinglish reply is read from its Devanagari copy", async () => {
    await panel().locator("li", { hasText: /Ho gaya, shift add kar di/ }).getByRole("button", { name: "Read aloud" }).click();
    await page.waitForFunction(() => /हो गया/.test(window.__spoken.at(-1) ?? ""));
  });

  await step("closing while it reads stops it", async () => {
    await slowVoice(true);
    await readAloud().last().click();
    await stopReading().waitFor();
    await panel().getByLabel("Message").focus();
    await page.keyboard.press("Escape");
    await panel().waitFor({ state: "detached" });
    await page.keyboard.press("Control+j");
    await panel().waitFor();
    if (await stopReading().count()) throw new Error("still shows Stop reading");
    await slowVoice(false);
  });

  await step("a conversation carried over from another visit can still be read aloud", async () => {
    await page.reload();
    // The sidebar's button, which waits for the page to be ready (a key press right after a reload can land before it is)
    await page.getByRole("button", { name: "Ask Buddy" }).first().click();
    await panel().getByText("Undone").first().waitFor();
    const before = await spokenCount();
    await readAloud().last().click();
    await page.waitForFunction((count) => window.__spoken.length > count, before);
    // A Hinglish reply from that visit is still read from its Devanagari copy
    await panel().locator("li", { hasText: /Ho gaya, shift add kar di/ }).getByRole("button", { name: "Read aloud" }).first().click();
    await page.waitForFunction(() => /हो गया/.test(window.__spoken.at(-1) ?? ""));
  });

  await step("reading a reply aloud turns the mic off, so its voice isn't heard as a request", async () => {
    await panel().getByRole("button", { name: "Talk" }).click();
    await page.waitForFunction(() => window.__listening === true);
    await readAloud().last().click();
    await page.waitForTimeout(300);
    if (await page.evaluate(() => window.__listening)) throw new Error("still listening while it reads");
  });

  await step("Save while the mic is open turns it off before saying it", async () => {
    await say("add a boathouse shift on the weekend");
    await panel().getByRole("button", { name: "Talk" }).click();
    await page.waitForFunction(() => window.__listening === true);
    const before = await spokenCount();
    await panel().getByRole("button", { name: "Add shift" }).click();
    await page.waitForFunction((count) => window.__spoken.length > count, before, { timeout: REPLY_MS });
    if (await page.evaluate(() => window.__listening)) throw new Error("still listening while it says Shift added.");
    await undoLatest();
  });

  await step("Stop works even when the browser never reports the end", async () => {
    await slowVoice(true);
    await page.evaluate(() => (window.__dropEnd = true));
    await readAloud().last().click();
    await stopReading().click();
    await stopReading().waitFor({ state: "detached", timeout: 1000 });
    await page.evaluate(() => (window.__dropEnd = false));
    await slowVoice(false);
  });

  await step("a spoken reply that arrives after closing is not read aloud", async () => {
    await panel().getByRole("button", { name: "Talk" }).click();
    await page.waitForFunction(() => window.__listening === true);
    const before = await spokenCount();
    const asked = page.waitForRequest("**/api/assistant/messages");
    heard.push("when is my next shift");
    await page.evaluate(() => window.__speak());
    await asked;
    await panel().getByLabel("Message").focus();
    await page.keyboard.press("Escape");
    await panel().waitFor({ state: "detached" });
    await page.waitForTimeout(1500);
    if ((await spokenCount()) !== before) throw new Error(`spoken with the panel closed: ${await page.evaluate(() => window.__spoken.at(-1))}`);
    await page.keyboard.press("Control+j");
    await panel().waitFor();
  });

  await step("tapping Talk and then typing before the mic is allowed leaves it off", async () => {
    // A permission prompt (or a slow microphone): the mic is granted a second after the tap
    await page.evaluate(() => {
      const media = navigator.mediaDevices;
      window.__getUserMedia = media.getUserMedia.bind(media);
      media.getUserMedia = (constraints) => new Promise((resolve) => setTimeout(resolve, 1000)).then(() => window.__getUserMedia(constraints));
    });
    await panel().getByRole("button", { name: "Talk" }).click();
    await panel().getByLabel("Message").fill("when is my next shift");
    await panel().getByLabel("Message").press("Enter");
    await page.waitForTimeout(2000);
    const listening = await page.evaluate(() => window.__listening);
    await page.evaluate(() => (navigator.mediaDevices.getUserMedia = window.__getUserMedia));
    if (listening) throw new Error("the mic came on after typing");
  });

  await step("a failing service shows why, offers Try again, and stops listening", async () => {
    if (LIVE) return;
    await panel().getByRole("button", { name: "Talk" }).click();
    await page.waitForFunction(() => window.__listening === true);
    heard.push("fail please");
    await page.evaluate(() => window.__speak());
    await panel().getByText("Buddy is busy right now — try again in a moment").waitFor();
    await panel().getByRole("button", { name: "Try again" }).waitFor();
    await panel().getByText("Tap the mic and talk, or type.").waitFor();
    if (await page.evaluate(() => window.__listening)) throw new Error("still listening after the failure");
    await shot("ai8-error");
  });

  await step("sharing through the assistant: the card shows the address, Share saves it, Undo stops it", async () => {
    if (LIVE) return;
    await panel().getByLabel("Message").fill("share my schedule with viewer e2e for a week");
    await panel().getByLabel("Message").press("Enter");
    const card = panel().getByRole("region", { name: "Share your schedule" });
    await card.getByText("viewer.e2e@test.local").waitFor({ timeout: REPLY_MS });
    await card.getByText(/not your pay or notes/).waitFor();
    await shot("ai9-share-card");
    await card.getByRole("button", { name: "Share schedule" }).click();
    await panel().getByText("Schedule shared.").waitFor({ timeout: REPLY_MS });
    const shares = await api("get", "/shares");
    if (!shares.some((share) => share.email === "viewer.e2e@test.local")) throw new Error("not shared");
    const line = panel().locator("li", { hasText: "Schedule shared." });
    await line.getByRole("button", { name: "Undo" }).click();
    await line.getByText("Undone").waitFor({ timeout: REPLY_MS });
    if ((await api("get", "/shares")).some((share) => share.email === "viewer.e2e@test.local")) throw new Error("Undo did not stop sharing");
  });

  await step("Esc closes it", async () => {
    await panel().getByLabel("Message").focus();
    await page.keyboard.press("Escape");
    await panel().waitFor({ state: "detached" });
  });

  await step("phone: the button above the tabs opens it ready to type; the mic starts only on Talk", async () => {
    const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, permissions: ["microphone"] });
    await hideDevBadge(phone);
    await signIn(phone);
    await phone.addInitScript(fakeVoice);
    await scriptHearing(phone);
    await scriptGemini(phone);
    await phone.addInitScript(() => localStorage.setItem("shiftbuddy.welcomeSeen", "yes"));
    const small = await phone.newPage();
    watch(small);
    await small.goto(`${BASE}/home`);
    await small.getByRole("button", { name: "Ask Buddy" }).click();
    const region = small.getByRole("region", { name: "Ask Buddy" });
    await region.getByText("Tap the mic and talk, or type.").waitFor();
    await small.waitForTimeout(1000);
    if (await small.evaluate(() => window.__listening)) throw new Error("listening as it opened");
    const reply = await say("when is my next shift?", small); // say() taps Talk
    if (!reply) throw new Error("no reply");
    const wide = await small.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    if (wide) throw new Error("the page scrolls sideways");
    await small.waitForTimeout(400);
    await shot("ai6-phone", small);
    await phone.close();
  });

  await step("a browser that can't record: no mic, and it says to type", async () => {
    const plain = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await hideDevBadge(plain);
    await signIn(plain);
    await plain.addInitScript(() => {
      localStorage.setItem("shiftbuddy.welcomeSeen", "yes");
      // An old browser: no way to record at all
      delete window.MediaRecorder;
    });
    const other = await plain.newPage();
    watch(other);
    await other.goto(`${BASE}/home`);
    await other.getByRole("button", { name: "Ask Buddy" }).click();
    const region = other.getByRole("region", { name: "Ask Buddy" });
    await region.getByText(/This browser can’t use the microphone/).waitFor();
    if (await region.getByRole("button", { name: "Talk" }).count()) throw new Error("a mic button that can't work");
    await shot("ai7-no-voice", other);
    await plain.close();
  });
} catch (error) {
  check("setup", false, error.message);
} finally {
  if (token) {
    const gone = await context.request.post(`${BASE}/api/account/deletion`, { headers: { Authorization: `Bearer ${token}` }, data: { password: "Testing123" } });
    console.log(`cleanup: test account deleted (${gone.status()})`);
  }
  await browser.close();
}

check(`no console or page errors (${problems.length})`, problems.length === 0, problems.slice(0, 6).join(" | "));
console.log(failed === 0 ? "\nALL PASSED" : `\n${failed} FAILED`);
process.exit(failed === 0 ? 0 : 1);
