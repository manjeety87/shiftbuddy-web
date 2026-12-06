# Assistant: listen only on a tap, speak only when spoken to — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The assistant's microphone turns on only when the mic button inside it is tapped, for one request; replies are spoken only for spoken requests; every reply gets its own speaker / stop button.

**Architecture:** Web-only. `assistantOpen.ts` stops opening with the mic on. `Assistant.tsx` drops the hands-free loop and the global voice preference, and instead marks each turn as spoken or typed; only a spoken turn's reply (and a Save on a card made by a spoken turn) is read aloud. `AssistantPanel.tsx` draws a speaker button per reply that reads it, and becomes Stop while it reads.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind v4, lucide-react icons, browser `speechSynthesis`; tests are Playwright scripts in `e2e/` (no unit-test runner in this repo).

**Spec:** `docs/superpowers/specs/2026-12-06-assistant-voice-on-tap-design.md`

## Global Constraints

- No backend change. No new dependencies.
- Read `node_modules/next/dist/docs/` before touching Next-specific APIs (AGENTS.md); this plan only touches client components.
- The microphone is never on unless the mic button in the panel was tapped for this request.
- A typed request (including the example chips and "Try again") is never spoken.
- Hinglish replies are read from the turn's Devanagari `speech` (Hindi voice), as `speak()` already does from the text's script.
- Accessible names (tests rely on them): mic `"Talk"` / `"Stop listening"` / `"Stop speaking"` (unchanged); per-reply speaker `"Read aloud"`, and `"Stop reading"` while it reads.
- Running the e2e: backend running (`../shiftbuddy-api`, `npm run dev`), site on 3210 (`npx next dev -p 3210`), then `node e2e/assistant.mjs`. Expected final line: `ALL PASSED`.
- Every task also passes `npm run typecheck` and `npm run lint` with no new errors.

## Review Focus

1. **Typing while the mic is open** — the mic is open, the person types and sends instead: listening stops, the reply is not spoken, and the mic stays off afterwards. (Task 2 test.)
2. **Save on a card from a spoken turn vs a typed turn** — "Shift added." is spoken only if the turn that produced the card was spoken. (Task 2 test.)
3. **Tapping a second speaker while one reads** — the first stops, the second reads, and only the second shows "Stop reading". (Task 3 test.)
4. **A conversation carried over from another visit** (Remember chats) — kept lines have no `speech`; their speaker still reads the shown text and doesn't throw. (Task 3 test.)
5. **Closing the panel mid-reading** — speech stops (existing `stopTalking` on close); no speaker stays in "Stop reading" on reopen. (Task 3 test.)

---

### Task 1: Opening the assistant never turns the mic on

**Files:**
- Modify: `src/features/assistant/assistantOpen.ts` (the `listen` flag and `openAssistant`)
- Modify: `src/components/shell/AppShell.tsx:42,90` (Ctrl/⌘ J, phone button)
- Modify: `src/components/shell/Sidebar.tsx:174`
- Modify: `src/features/assistant/Assistant.tsx` (the `onAssistantOpenChange` effect)
- Test: `e2e/assistant.mjs`

**Interfaces:**
- Produces: `openAssistant(): void`, `toggleAssistant(): void`, `closeAssistant(): void`; `OpenState` becomes `{ open: boolean }` (no `listen`).

- [ ] **Step 1: Change the e2e expectations (failing first)**

In `e2e/assistant.mjs`:
- Rename the first step to `"Ctrl J opens the assistant ready to type, the mic off, with examples to start from"`; replace `await panel().getByText("Listening…").waitFor();` with
  ```js
  await panel().getByText("Tap the mic and talk, or type.").waitFor();
  if (await page.evaluate(() => window.__listening)) throw new Error("listening as it opened");
  await page.waitForFunction(() => document.activeElement?.id === "assistant-input");
  ```
- Phone step: rename to `"phone: the button above the tabs opens it ready to type; the mic starts only on Talk"`; replace `await region.getByText("Listening…").waitFor();` with the same "Tap the mic…" + not-listening assertions (on `small`).

- [ ] **Step 2: Run it and see those two steps fail**

Run: `node e2e/assistant.mjs`
Expected: `FAIL  Ctrl J opens the assistant ready to type…` and `FAIL  phone: …` (it opens listening).

- [ ] **Step 3: Implement**

`assistantOpen.ts`: drop `listen` from `OpenState`, `openAssistant = () => publish({ open: true })`. Update callers' types (`AppShell.tsx`, `Sidebar.tsx` compile unchanged in behaviour). In `Assistant.tsx` the open-change effect only stops talking on close: `if (!next.open) stopTalking();`.

- [ ] **Step 4: Run and see them pass**

Run: `node e2e/assistant.mjs` — the two renamed steps PASS. (Later steps that rely on the mic being on at open may now fail; Task 2 fixes the `say` helper. Note which fail.)
Run: `npm run typecheck && npm run lint` — clean.

- [ ] **Step 5: Commit**

```bash
git add src/features/assistant/assistantOpen.ts src/features/assistant/Assistant.tsx src/components/shell/AppShell.tsx src/components/shell/Sidebar.tsx e2e/assistant.mjs
git commit -m "Assistant: opening it never turns the mic on"
```

---

### Task 2: One request per tap; only spoken requests get a spoken reply

**Files:**
- Modify: `src/features/assistant/Assistant.tsx` (remove `handsFree`, `resume`'s restart, `voice` preference; add per-turn `spoken`)
- Modify: `src/features/assistant/AssistantPanel.tsx` (remove the header voice toggle and the `voice` / `onVoice` props)
- Modify: `src/lib/preferences.ts:17,33` (remove `assistantVoice`)
- Test: `e2e/assistant.mjs`

**Interfaces:**
- Consumes: Task 1's `openAssistant()`.
- Produces (used by Task 3): `Message` gains `speech?: string` — the turn's Devanagari copy (`turn.speech`) stored on the assistant line. `send(text: string, spoken?: boolean)` in `Assistant.tsx`; `sendVoice` calls `send(heard, true)`; everything else calls `send(text)` (typed).

- [ ] **Step 1: Update the e2e (failing first)**

- `say(text, target)`: before waiting for `__listening`, tap the mic if it isn't on:
  ```js
  if (!(await target.evaluate(() => window.__listening))) await target.getByRole("region", { name: "Assistant" }).getByRole("button", { name: "Talk" }).last().click();
  ```
  (`.last()`: over a shift's panel the pill's button is the visible one.)
- After the `"haan sahi hai add kardo"` step, add step `"after a spoken reply the mic is off until Talk is tapped again"`: wait 500 ms, then `if (await page.evaluate(() => window.__listening)) throw new Error("listening again by itself")`.
- The pill step: replace `await pill.getByRole("button", { name: "Stop listening" }).waitFor();` with `await pill.getByRole("button", { name: "Talk" }).waitFor();`, and rename the step's tail to `"…the assistant shrinks to a pill"`.
- `"typing works the same way, and the Save button saves"` → rename `"typing gets a reply in the chat only, never spoken; Save on a typed card is silent"`. Drop the `Stop listening` click and the `__spoken` wait. Instead record `before = window.__spoken.length`, send, wait for `Add shift`, click it, wait for `"Shift added."`, wait 500 ms, then assert `window.__spoken.length === before`.
- New step after it: `"typing while the mic is open stops listening and the reply is not spoken"`: click `Talk`, wait for `__listening === true`, record `before`, fill and send `"when is my next shift"`, wait for the reply text `/Your next shift is at Boathouse/`, wait 500 ms, assert `__listening === false` and `__spoken.length === before`.
- New step: `"Save on a card from a spoken request is spoken"`: `await say("add a boathouse shift next friday")`, then record `before`, click `Add shift`, wait for `"Shift added."`, `waitForFunction(count => window.__spoken.length > count, before)`, and assert `window.__spoken.at(-1) === "Shift added."`. Then `await undoLatest()` so later counts hold.
- Replace the `"replies can be silenced (kept)…"` step with `"no global voice switch and no language switch"`: assert `panel().getByRole("button", { name: /Read replies aloud|Stop reading replies aloud/ })` has count 0 and the `हिन्दी` radio still has count 0.

- [ ] **Step 2: Run and see the new/changed steps fail**

Run: `node e2e/assistant.mjs`
Expected FAILs: "after a spoken reply the mic is off…", "typing gets a reply in the chat only…", "typing while the mic is open…", "no global voice switch…".

- [ ] **Step 3: Implement in `Assistant.tsx`**

- Remove `handsFree` state, `usePreference("assistantVoice")`, and `setPreference` use. `resume()` becomes `setPhase("idle")` only (rename to `settle`).
- `startTalking()` = `stopSpeaking(); setPhase("idle"); startListening();` `stopTalking()` = `stopListening(); stopSpeaking(); setPhase(idle if speaking)`.
- `send(text, spoken = false)`: `finishTurn(turn, spoken)` adds the line with `speech: turn.speech ?? undefined`, and calls `say(turn.speech ?? turn.reply)` only when `spoken`.
- Keep a ref `cardSpoken` set to `spoken` whenever a turn sets a non-null `pending`; `save()` speaks `savedText(saved)` only when `cardSpoken.current`.
- `sendVoice` → `await send(heard, true)`; an empty `heard` → `settle()` (no re-listen).
- The 30 s sleep effect stays, calling `stopTalking`.
- `failTurn`/`sendVoice` error paths: drop `setHandsFree(false)`.

- [ ] **Step 4: Implement in `AssistantPanel.tsx` and `preferences.ts`**

Remove the header `Volume2/VolumeX` button, the `voice` and `onVoice` props, and their imports. Remove `assistantVoice` from `preferences.ts` (default and the parse branch).

- [ ] **Step 5: Run and see it pass**

Run: `node e2e/assistant.mjs` → `ALL PASSED`.
Run: `npm run typecheck && npm run lint` → clean.

- [ ] **Step 6: Commit**

```bash
git add src/features/assistant/Assistant.tsx src/features/assistant/AssistantPanel.tsx src/lib/preferences.ts e2e/assistant.mjs
git commit -m "Assistant: one request per tap, and only a spoken request gets a spoken reply"
```

---

### Task 3: A speaker button on every reply, Stop on the same button

**Files:**
- Modify: `src/features/assistant/Assistant.tsx` (which line is being read)
- Modify: `src/features/assistant/AssistantPanel.tsx` (the button on each assistant line)
- Test: `e2e/assistant.mjs`

**Interfaces:**
- Consumes: Task 2's `Message.speech?: string`; `speak(text): Promise<void>` and `stopSpeaking()` from `speech.ts` (unchanged).
- Produces: `PanelProps` gains `reading: number | null` (the id of the line being read) and `onReadAloud: (message: Message) => void`.

- [ ] **Step 1: Write the e2e (failing first)**

Add after the "Save on a card from a spoken request is spoken" step:

- `"a reply's speaker reads it, and becomes Stop while it reads"`: make the stand-in voice slow for this step (`page.evaluate(() => (window.__slowVoice = true))`, and in `fakeVoice`'s `speak`: `setTimeout(() => utterance.onend?.(), window.__slowVoice ? 3000 : 80)`; `cancel` calls the pending utterance's `onend` immediately). Record `before`; click the last `"Read aloud"` button in the panel; assert `__spoken.length === before + 1` and `__spoken.at(-1)` equals that reply's text; assert a `"Stop reading"` button is visible; click it; assert `"Stop reading"` count becomes 0.
- `"a second speaker stops the first and reads its own"`: click `"Read aloud"` `.nth(0)`, then `.nth(1)`; assert exactly one `"Stop reading"` button and that `__spoken.at(-1)` is the second line's text. Click `"Stop reading"`; reset `__slowVoice = false`.
- `"a Hinglish reply is read from its Devanagari copy"`: on the line `/Ho gaya, shift add kar di/`, click its `"Read aloud"`; assert `__spoken.at(-1)` matches `/हो गया/`.
- `"closing while it reads stops it"`: slow voice on, click a `"Read aloud"`, press Escape in the input, reopen with `Control+j`, assert `"Stop reading"` count 0; slow voice off.
- `"a conversation carried over from another visit can still be read aloud"` (Remember chats is on from the earlier step): `page.reload()`, open with `Control+j`, wait for `"Undone"`, click the last `"Read aloud"`, assert `__spoken` grew by one and no page errors were recorded (the existing `problems` check covers it).

- [ ] **Step 2: Run and see them fail**

Run: `node e2e/assistant.mjs`
Expected: FAIL on the five new steps (no "Read aloud" button).

- [ ] **Step 3: Implement**

`Assistant.tsx`: state `reading: number | null`. `readAloud(message)`: if `reading === message.id` → `stopSpeaking()`; else `stopSpeaking()`, `setReading(message.id)`, `await speak(message.speech ?? message.text)`, then clear `reading` only if it is still this id (functional `setReading(current => current === id ? null : current)`). Auto-speaking a spoken turn's reply sets `reading` to the new line's id the same way, so its button shows Stop too. `stopTalking` (and close) clears `reading`.

`AssistantPanel.tsx`: on each non-failed assistant line, after the text, a small round icon button (`size-7`, quiet style like the header buttons): `Volume2` with `aria-label="Read aloud"`, or `Square` (filled, like the mic's stop) with `aria-label="Stop reading"` when `reading === message.id`; `onClick={() => props.onReadAloud(message)}`. Hidden when `canSpeak()` is false.

- [ ] **Step 4: Run and see it pass**

Run: `node e2e/assistant.mjs` → `ALL PASSED`.
Run: `npm run typecheck && npm run lint` → clean.

- [ ] **Step 5: Commit**

```bash
git add src/features/assistant/Assistant.tsx src/features/assistant/AssistantPanel.tsx e2e/assistant.mjs
git commit -m "Assistant: a speaker on every reply, Stop on the same button"
```
