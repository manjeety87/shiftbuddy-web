# ShiftBuddy backlog

> Working rule (all projects, `~/.claude/CLAUDE.md`): research on the web → decide → cross-question → repeat until it holds.

Everything Mann has asked for, decided or deferred, in one place. Newest decisions
are dated. **web** = this repo, **api** = `../shiftbuddy-api`.

Status: ✅ done · 🚧 in progress · 📋 planned (decided, not started) · 💭 idea / open question · ⏸ deferred

---

## 1. Assistant (the AI / voice agent)

| # | Item | Status | Notes |
|---|---|---|---|
| 1.1 | **Mic only on a tap; speak only when spoken to** | ✅ 2026-12-06, live 2026-12-09 | web. Opening never listens; one request per tap; typed → chat only; 🔊 Read aloud / ⏹ Stop on every reply; own voice never recorded. Spec + plan in `docs/superpowers/`. |
| 1.2 | **Eval suite of real sentences** (measure the agent) | ✅ 2026-12-09 | api `npm run eval:assistant` (`--repeat N`, `--only`, `--models`). 35 cases (add, edit, remove, missed, jobs, questions, sharing, opening pages) in English/Hinglish/Hindi, graded by code on the card, action and reply language. Baseline 76% → 97% after the fixes it found. |
| 1.3 | **Understanding edits** | ✅ 2026-12-09 (eval) | api. Which shift ("22 Nov 6–9 → 5:30–9" picks the old time to find it, the new time to set); dates outside the prompt's −7/+14 days must be looked up (`find_shifts` by date + start); move a shift to another job; change a job's role. |
| 1.4 | **Reply the way the user talks** | ✅ 2026-12-09 | Hinglish word list ~150 everyday words; the prompt states the detected language; Devanagari in → Devanagari out even when the model slips; `speech` required. Was: | api. English → English, Hinglish (Hindi meaning, Roman letters) → Hinglish, Hindi → Devanagari. Today a ~30-word list decides (`languageOf`); quick replies get it wrong for mixed messages. |
| 1.5 | **Sharing through the assistant** (invite, list, revoke) | ✅ 2026-12-09 | share_schedule / stop_sharing cards with Undo; prompt lists who sees the schedule. Was: | api. `share.service.js` exists; the agent has no tools for it. Full CRUD for shifts, jobs, hours, sharing. |
| 1.6 | **Few-shot retrieval ("RAG")** | 💭 | api. Retrieve the 3–5 most similar eval cases into the prompt. Only after 1.2, measured before/after. Plain RAG over shifts rejected: shifts are found by exact date/time, not by similarity. |
| 1.7 | **Bulk input** | 💭 | api. 500-char message limit, 14 shifts per card, add shifts and hours are separate cards, clashing shifts on a multi-shift card are skipped silently. Test pack for 67 shifts: `~/shiftbuddy-agent-test.md`, `~/shiftbuddy-shifts-simple.txt`. |
| 1.8 | **Schedule context is cut silently** | ✅ 2026-12-09 | Upcoming first, ≤10 past, the prompt says when cut. Was: | api. Prompt shows ≤40 shifts oldest-first (upcoming ones can drop off); `find_shifts` caps at 40; the model isn't told. |
| 1.9 | **Faster voice** (Gemini Live API, streaming) | 💭 | api + web. Today: record → transcribe call → reply call → browser voice. |
| 1.10 | **Turn logs** (what was said, tool called, saved, latency) | 💭 | api. Needed to see success rate. |
| 1.11 | **Gemini 4 models** | 💭 | api. `src/utils/gemini.js` lists only 3.x; check free-tier quota first. |
| 1.12 | Speaker button is 28 px (phone wants ~44 px) | ✅ 2026-12-09 | 32 px circle, 44 px touch area. |
| 1.13 | Hinglish replies from an earlier visit are read in Roman letters by an English voice | ✅ 2026-12-09 | Kept lines carry `speech`. |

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
| 2.12 | **Go-live setup (Mann)** | ✅ Render + migrations 2026-12-09; **cron-job.org still to do** (third job now `*/30 0-8 * * 3,4`) | On Render: `WEB_APP_URL`, `TICK_SECRET` (32+ chars), keep `NODE_ENV=production`. On cron-job.org: 3 jobs → `POST <api>/api/internal/tick`, header `X-Tick-Secret`, UTC `0 */6 * * *`, `0 23 * * 2,3`, `0 0-8 * * 3,4`. Run `prisma migrate deploy` on production. Details: api `docs/BACKEND_GUIDE.md` §7a. |
| 2.13 | Note: Vancouver is UTC−7 all year from Nov 2026 (tz 2026e) | ℹ️ | Found while testing; luxon follows it, nothing to change. |
| 2.10 | Reminder worldwide | 💭 later | Once the app is published outside North America: more ping hours or a paid always-on server. |
| 2.11 | Phone app sends its time zone | 📋 follow-up | The phone app's code isn't in these repos. |
| 2.8 | Firebase instead of Postgres | ❌ decided no | Would mean rewriting every service; Firebase scheduled functions need the paid Blaze plan; the database isn't the problem. |

## 3. Data & testing

| # | Item | Status | Notes |
|---|---|---|---|
| 3.1 | PDF statement hours into dev | ✅ | `npm run copy-to-dev` (api) copies a production account into dev; or the assistant test pack (1.7). |
| 3.2 | Other e2e suites failing | ✅ 2026-12-09 | Fixed: login/register scrolled sideways at 320 px (Google button), a missed-shift reason picked while loading was wiped, stale loads could fill another record's form; the tests hid behind next dev's badge. Was: | web, on `:3000`: smoke (delete-shift Undo, sidebar log-out), features (missed called-off, copy a shift), layout (login/register at 320×568), Google Sign-In origin errors on `:3000`. Believed pre-existing, not proven. |

| 3.3 | Production login has no "Continue with Google" | ✅ 2026-12-19 (Mann) | `NEXT_PUBLIC_GOOGLE_CLIENT_ID` added in Vercel, and the Vercel URL in the client's authorised origins in Google Cloud. |
| 3.4 | npm audit | ✅ 2026-12-09 | 0 findings in both repos (overrides for Prisma's/MJML's dev-tool deps). |

## 5. Errors (2026-12-10)

| # | Item | Status | Notes |
|---|---|---|---|
| 5.1 | **Friendly errors everywhere** | ✅ | "Waking up ShiftBuddy…" while the free server starts (requests wait, saves sent once); global-error + sign-in error screens; 500s say "we've been told". |
| 5.2 | **Every error kept** | ✅ | API 500s/crashes/background jobs + browser crashes and 404s → Postgres, grouped, scrubbed, last 10 samples. |
| 5.3 | **Triage agent** | ✅ | Rules for known noise (free DB, Gemini busy, Resend quota, network), Gemini with the code around the frames for the rest → bug / noise / watch. Live check: found the cause and a concrete fix. |
| 5.4 | **Bug email** | ✅ | Bugs only, ≤5 a UTC day, to `ALERT_EMAIL`, with cause and suggested fix. |
| 5.5 | **Errors page** | ✅ | `/admin/errors` for `ADMIN_EMAILS`. |
| 5.6 | **Go-live (Mann)** | ✅ 2026-12-19 (Mann) | Error tables migrated on production; `ALERT_EMAIL` and `ADMIN_EMAILS` set on Render. |
| 5.9 | **Roles (RBAC): owner + admins** | ✅ 2026-12-14 | Owner = `OWNER_EMAILS` (verified only, never removable in-app); admins added/removed by the owner on `/admin/people` after a password step-up; permissions checked on the server every request; refused → 404; history of grants, removals and refusals. **Mann: run `prisma migrate deploy` on production (tables `user_roles`, `admin_audit`), and rename `ADMIN_EMAILS` → `OWNER_EMAILS` on Render (the old name still works).** |
| 5.7 | Refresh token: leaving a page mid-refresh could sign you out | ✅ 2026-12-14 | The token swapped last works once within 30 s (Okta's default; IETF draft cap 60 s). Layout e2e 3/3 after (was 1 in 3 failing). **Mann: `prisma migrate deploy` on production (table `session_rotations`).** |
| 5.8 | **Lifecycle emails** | ✅ 2026-12-14 | Confirm-your-email, sharper welcome, get started, last nudge, Sunday week ahead (on by default), a question from Mann, win-back, new sign-in. One check-in per person every 3 days; three switches in Settings; each recorded so it never goes twice; nothing promotional (CASL). **Mann: `prisma migrate deploy` on production (table `lifecycle_emails`); on Render `FEEDBACK_REPLY_TO`; two cron-job.org pings `0,30 20-23 * * 0` and `0,30 0-4 * * 1` (UTC).** |
| 5.10 | **No accidental close while work is on its way** | ✅ 2026-12-18 (local) | Mann's ask after Scan closed mid-read. Every panel (`Sheet`): while a save/delete/undo is on its way, Close and Cancel are off and Esc / a click outside do nothing; it closes by itself when the answer comes (saves time out at 15 s, so never stuck long). Scan reading (≤60 s, nothing saved): Close/Esc/Cancel ask "Stop reading this schedule?" → Keep Waiting / Stop and Close, and Stop really aborts the request (`AbortController`, `signal` option in `lib/api.ts`). Whole app: reload or close the tab while a save is pending → the browser asks first (`beforeunload`). Why lock and not confirm for saves: a sent write can't be called back, so a "Cancel" would lie and closing would hide whether it saved (→ saved twice). Sources: Mantine "prevent modal from closing", Foreman #11908, Zabbix ZBX-26862, Chrome "platform controls dismiss dialog". `e2e/closing.mjs` (13 checks). |
| 5.13 | **A server error signed people out** | ✅ 2026-12-18 (local) | Found while testing Buddy: on opening the app (`session.tsx`) and on a refresh mid-visit (`api.ts`), *any* answer that wasn't OK (a 500 too) cleared the sign-in and sent the person to the login page. Seen for real: the dev backend's database pool timed out (Prisma "Timed out fetching a new connection", `session.service.js:80`) → 500 on `/auth/refresh-token` → signed out. Now only 401/403 (the backend's real refusals) sign out; anything else keeps the session and shows "Can't reach ShiftBuddy" with Try Again. Test in `e2e/closing.mjs`. |
| 5.14 | **Backend: two refreshes at once can sign you out** | ✅ 2026-12-18 (local, api) — fixed: the replaced token is recorded before the swap, and a lost race re-checks the grace; 3 new tests in `test/sessionGrace.test.js` (2 fail on the old code); the browser reproduction went from 4 of 6 signed out to 0 of 10. Problem was: | api. Reproduced 4 of 6 times: load a page and leave it at once (a reload during startup on a slow phone, a quick tap) and the next load's refresh gets 401 "Session invalid" → signed out. In `session.service.js` `swap()`: the token swap and the "just rotated" record (`session_rotations`) are two separate writes, so a refresh landing between them looks like reuse and the session is deleted; and of two refreshes racing with the same token, the loser gets 401. Fix: both writes in one transaction; a lost race re-checks the 30 s grace instead of refusing. No migration. Was 5.7 (fixed the lost answer, not this race). Needs Mann's OK to edit the api repo. |
| 5.11 | **Backend: stop Gemini when the reader leaves** | ✅ 2026-12-19 (local, api) | `utils/clientGone.js` (the *response* closing; a request "closes" once its body is read) → `signal` in `utils/gemini.js`: no further model, no second pass. Seen through the local Next proxy: the API stopped about 50 ms after the browser did. **Saves less than hoped:** Google's SDK says aborting is "a client-only operation" and the call already on its way is still charged; what is saved is the fallback calls after it (up to 6 more). Not verified: whether Vercel's proxy passes the stop on (undocumented); if not, it behaves as before. Check on staging: Render's log says "OCR stopped: the person left". |
| 5.12 | **Saves that time out but went through** | ✅ 2026-12-19 (local, api + web) | One `Idempotency-Key` per open form or assistant card (`lib/saveKey.ts`); the API does it once and gives a repeat the first answer (`middleware/idempotency.js`, table `idempotency_keys`, kept a day). On new shift, bulk, copy, new job, new hours, assistant card. A repeat while the first is still saving waits up to 10 s. Refusals keep nothing, so "Save Anyway" works. Form changed after a lost answer → "Your first save went through…" instead of a second one. Lists refresh after a lost answer. Why not others: a 409 at once (the person would have to time their retry); in memory (Render restarts lose it); the key as the row's id (doesn't cover bulk and copy). Left out: a spoken "yes" to the assistant (it already says it may have saved). Sources: Stripe idempotent requests; IETF draft idempotency-key-header; brandur.org/idempotency-keys. Works unprotected until the migration runs. |
| 5.15 | **A slow scan fails for the person** | ✅ 2026-12-19 (on dev) | api + web. `firstAnswer` (`utils/gemini.js`): the next model joins after 8 s, or at once when one refuses; the first answer wins; 45 s at most. The app waits 75 s; Next's local proxy 120 s, as Vercel does. The light model comes last and can miss shifts on a bad photo without saying so, so its result says `quickRead` and every row is marked. The free Gemini tier allows 20 requests a day per model (seen 2026-12-19): with more users most scans fall to the light model until billing is on. |
| 5.16 | **A scanned shift that clashes is left out, not shown as a clash** | ✅ 2026-12-19 (on dev) | api + web. `POST /shifts/bulk` takes `clashes`: `ask` (the scan panel) saves nothing and lists the clashes with another job; then Go Back, Leave Out or Add Anyway. The same job at the same time is still skipped as a duplicate. Default `skip`: the phone app, copy and Undo are unchanged. Test: `e2e/scan.mjs`. Copying a week still leaves clashes out, and says they overlap. |
| 5.17 | **20 scans a day for each person** | ✅ 2026-12-19 (local) | api + web. Everyone shares one Gemini key, so each person gets their own share, counted in the database (`scan_usage`, `services/scanUsage.service.js`), midnight to midnight where they are. A read that found nothing or was stopped counts (Google charges for it); one that failed on our side is given back. The scan panel shows “15 of 20 scans left today”. Before the migration scans work uncounted. Separate keys per person were dropped: Google counts per project, not per key. Doesn't raise Google's own limit: that needs billing. |

## 4. Skills installed (global)

gemini-api-dev, gemini-live-api-dev, llm-evaluation, prompt-engineering-patterns,
speech-to-text, text-to-speech, voice-agents. Proposed for email, not installed yet:
`resend/resend-skills@resend` (25.8K installs, official).
