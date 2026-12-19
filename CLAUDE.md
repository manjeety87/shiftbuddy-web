@AGENTS.md

# ShiftBuddy web: project notes for Claude Code

`AGENTS.md` above is written and re-added by `next dev`. Do not edit it. Put project instructions in this file.

## Marketing website

Follow `docs/WEBSITE_PLAN.md`. Its "Repo facts" and "Confirmed decisions" sections are the source of truth.

- Work one phase at a time and stop for my review after each phase. Start in plan mode.
- Do not invent the domain, prices, user counts, ratings, testimonials or store badges. Use `YOUR-DOMAIN` until I give the real one.
- Do not rename existing app URLs. Marketing pages go in a new `(marketing)` route group and must be static, with no backend calls (the waitlist submit is the only exception, and only when the visitor presses the button).
- Update `src/proxy.ts` carefully: signed-out visitors may open the public marketing pages; everything else keeps today's behaviour.
- Before finishing a phase run `npm run typecheck`, `npm run lint`, `npm run build` and `npm run test:e2e`, and add e2e checks for what changed.
- Nothing goes to `staging` or `main` untested. `npm run verify` runs all four (it starts its own server; the API must be up on 5001), and `.githooks/pre-push` runs it before any push to those two and stops the push if a check fails. Never skip it (`--no-verify`). Each clone turns the hook on once with `git config core.hooksPath .githooks`.
- A bug Mann finds gets a test that fails without the fix first, then the fix (2026-12-19: the picker slid sideways on a phone; no check tapped past the first chips).
- Do not commit unless I ask.
- The backend is a separate repo, `../shiftbuddy-api`, with its own `CLAUDE.md` and `docs/WEBSITE_PLAN_BACKEND.md`. Section 11 of the plan lists the work that needs it (waitlist, admin view, domain settings). Do not edit the other repo from this session without asking me. Never run production migrations; give me the command.
- At the end of every phase, update section 0 (Status and log) of `docs/WEBSITE_PLAN.md`: mark the phase, add one dated log line with what changed and what is next. Any decision that changes the plan is written into the plan file, not just said in chat.
