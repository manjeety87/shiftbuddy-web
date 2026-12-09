# ShiftBuddy backlog

> Working rule (all projects, `~/.claude/CLAUDE.md`): research on the web → decide → cross-question → repeat until it holds.

Everything Mann has asked for, decided or deferred, in one place. Newest decisions
are dated. **web** = this repo, **api** = `../shiftbuddy-api`.

Status: ✅ done · 🚧 in progress · 📋 planned (decided, not started) · 💭 idea / open question · ⏸ deferred

---

## 1. Assistant (the AI / voice agent)

| # | Item | Status | Notes |
|---|---|---|---|
| 1.1 | **Mic only on a tap; speak only when spoken to** | ✅ 2026-12-06 | web, branch `dev`, commits `25f6380..bb4845e`, not pushed. Opening never listens; one request per tap; typed → chat only; 🔊 Read aloud / ⏹ Stop on every reply; own voice never recorded. Spec + plan in `docs/superpowers/`. |
| 1.2 | **Eval suite of real sentences** (measure the agent) | 📋 next | api. Golden cases: Hinglish, English, mixed; "22 Nov ki 6–9 wali shift 5:30–9 kardo"; bulk adds. Run against each Gemini model in the fallback list. Order agreed: 1.1 → 1.2 → 1.3 → 1.4. |
| 1.3 | **Understanding edits** | 📋 | api. Which shift ("22 Nov 6–9 → 5:30–9" picks the old time to find it, the new time to set); dates outside the prompt's −7/+14 days must be looked up (`find_shifts` by date + start); move a shift to another job; change a job's role. |
| 1.4 | **Reply the way the user talks** | 📋 | api. English → English, Hinglish (Hindi meaning, Roman letters) → Hinglish, Hindi → Devanagari. Today a ~30-word list decides (`languageOf`); quick replies get it wrong for mixed messages. |
| 1.5 | **Sharing through the assistant** (invite, list, revoke) | 📋 | api. `share.service.js` exists; the agent has no tools for it. Full CRUD for shifts, jobs, hours, sharing. |
| 1.6 | **Few-shot retrieval ("RAG")** | 💭 | api. Retrieve the 3–5 most similar eval cases into the prompt. Only after 1.2, measured before/after. Plain RAG over shifts rejected: shifts are found by exact date/time, not by similarity. |
| 1.7 | **Bulk input** | 💭 | api. 500-char message limit, 14 shifts per card, add shifts and hours are separate cards, clashing shifts on a multi-shift card are skipped silently. Test pack for 67 shifts: `~/shiftbuddy-agent-test.md`, `~/shiftbuddy-shifts-simple.txt`. |
| 1.8 | **Schedule context is cut silently** | 💭 | api. Prompt shows ≤40 shifts oldest-first (upcoming ones can drop off); `find_shifts` caps at 40; the model isn't told. |
| 1.9 | **Faster voice** (Gemini Live API, streaming) | 💭 | api + web. Today: record → transcribe call → reply call → browser voice. |
| 1.10 | **Turn logs** (what was said, tool called, saved, latency) | 💭 | api. Needed to see success rate. |
| 1.11 | **Gemini 4 models** | 💭 | api. `src/utils/gemini.js` lists only 3.x; check free-tier quota first. |
| 1.12 | Speaker button is 28 px (phone wants ~44 px) | ⏸ minor | web. |
| 1.13 | Hinglish replies from an earlier visit are read in Roman letters by an English voice | ⏸ minor | api + web. Kept conversation doesn't store `speech`. |

## 2. Sharing emails

| # | Item | Status | Notes |
|---|---|---|---|
| 2.1 | **Schedule-change email to people you share with** | ✅ built 2026-12-09 (review running) | api. Add / change / remove of any shift → one email per viewer listing what changed by day (old → new), so they know without opening the app. "View schedule" button. |
| 2.2 | Batching | 📋 2026-12-08 | **Sliding 10 min**: every change restarts the timer; capped at **60 min** after the first change. Sends the **net** difference vs. what the viewer last received; no difference → no email. |
| 2.2a | Never lost, never twice | 📋 | State per share (last snapshot sent + "changed" mark), lease before sending, Resend `Idempotency-Key` (24 h), retry with backoff, full reconcile every 6 h. Snapshot = all future shifts (a fixed horizon would report old shifts as "added"). Job renames not emailed. |
| 2.3 | Who gets it | 📋 | Active share + verified account + not turned off. Pending invites get the invite email (2.5). |
| 2.4 | Running it on free Render | ✅ built; **setup on Render + cron-job.org still to do** (2.12) | In-process check every minute (server stays awake ~15 min after a change, so 10-min batches send on time) + cron-job.org → `POST /internal/tick` (secret header) **every 6 h, plus hourly Tue/Wed 23:00–05:00 UTC** for the reminder. ≈ 45 of 750 free h/month (shared with the dev service). Tick also runs at server start. |
| 2.4a | Resend free limit | 📋 | 100 emails/day, 3,000/month; sending pauses at the cap. Order: invites → change emails → reminders; the rest goes next day. |
| 2.5 | **Invite email** when sharing starts | ✅ built | api. Today sharing sends no email at all. Takes the baseline snapshot. |
| 2.6 | **Weekly "next week is empty" reminder** | ✅ built | Tue, and Wed if still empty; **8 PM local, or 30 min after a shift that covers 8 PM** (research: clicks peak 8–9 PM; fixed hours collide with shifts). Only for people with a job and a shift in the last 28 days. Needs `User.timeZone` (new). Opt-out switch + stop link. |
| 2.7 | **Email template** | ✅ built — every email (codes, notices, new welcome email) | One responsive MJML template (Gmail, Outlook, Apple Mail; phone to desktop; dark mode) with one button, escaped user text, plain-text part. Mockup reviewed before build (`/emil-design-eng`, `/frontend-design`). |
| 2.9 | Design doc | ✅ decisions | `../shiftbuddy-api/docs/superpowers/specs/2026-12-08-sharing-emails-design.md`. Reminder **North America only for now**; no default time zone (no reminder until a device reports one). Next: email template mockup → plan. |
| 2.12 | **Go-live setup (Mann)** | 📋 | On Render: `WEB_APP_URL`, `TICK_SECRET` (32+ chars), keep `NODE_ENV=production`. On cron-job.org: 3 jobs → `POST <api>/api/internal/tick`, header `X-Tick-Secret`, UTC `0 */6 * * *`, `0 23 * * 2,3`, `0 0-8 * * 3,4`. Run `prisma migrate deploy` on production. Details: api `docs/BACKEND_GUIDE.md` §7a. |
| 2.13 | Note: Vancouver is UTC−7 all year from Nov 2026 (tz 2026e) | ℹ️ | Found while testing; luxon follows it, nothing to change. |
| 2.10 | Reminder worldwide | 💭 later | Once the app is published outside North America: more ping hours or a paid always-on server. |
| 2.11 | Phone app sends its time zone | 📋 follow-up | The phone app's code isn't in these repos. |
| 2.8 | Firebase instead of Postgres | ❌ decided no | Would mean rewriting every service; Firebase scheduled functions need the paid Blaze plan; the database isn't the problem. |

## 3. Data & testing

| # | Item | Status | Notes |
|---|---|---|---|
| 3.1 | PDF statement hours into dev | ✅ | `npm run copy-to-dev` (api) copies a production account into dev; or the assistant test pack (1.7). |
| 3.2 | Other e2e suites failing | 💭 | web, on `:3000`: smoke (delete-shift Undo, sidebar log-out), features (missed called-off, copy a shift), layout (login/register at 320×568), Google Sign-In origin errors on `:3000`. Believed pre-existing, not proven. |

## 4. Skills installed (global)

gemini-api-dev, gemini-live-api-dev, llm-evaluation, prompt-engineering-patterns,
speech-to-text, text-to-speech, voice-agents. Proposed for email, not installed yet:
`resend/resend-skills@resend` (25.8K installs, official).
