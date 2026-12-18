# Buddy: ShiftBuddy's icon, mascot and illustrations

Plan and decisions so any session can carry on. Read this whole file before working on it.

## 0. Status and log

| Step | What | Status |
|---|---|---|
| 1 | Research + design canvas (icon directions, Buddy's moods, in-app screens, Lottie vs SVG) | ✅ 2026-12-17 |
| 2 | Mann picks: icon direction (A, B or C), keep Buddy, which moods | 🟡 in-app board approved ("I like this", 2026-12-18); icon direction **not yet picked** |
| 3 | Build in the app, locally on `dev` (component, empty states, loading, Scan, Getting started done, icon/favicon) | 📋 next, after step 2 |
| 4 | Screenshots to Mann; push only when he says (see the UI-changes-local-first rule) | 📋 |

- 2026-12-17: researched formats and illustration use; built the design canvas (link below). Recommended icon A (Stopwatch buddy) and SVG + CSS for Buddy. Installing the Lottie skills (`diffusionstudio/lottie@text-to-lottie`, `lottiefiles/motion-design-skill@motion-design`) was blocked; the Lottie file was written as code instead.
- 2026-12-18: Mann approved board 3 (Buddy in the app: Home empty "Day off", "You're all set" with "Done", Scan "Reading"). Next: ask him for the icon direction, then step 3.

## 1. The design canvas (saved in Claude)

- Link: https://claude.ai/artifact/HcSCgowVJ6qVe5YCp8Jmar (slug `8684c80f-06fe-4a84-a151-cf9953b74a93`, private to Mann)
- Boards: `Main` (1 · three icon directions), `Mascot` (2 · six moods, theme + light/dark switcher, interactive), `InApp` (3 · phone screens, **approved**), `Lottie` (4 · same animation as Lottie JSON vs SVG + CSS). Components: `Mark` (the icon, props `concept` a|b|c, `size`), `Buddy` (props `mood`, `size`).
- A copy of every board's source is in `docs/design/buddy/` (`.dc.html` files), plus the Lottie generator `make-buddy-lottie.mjs` and its output `buddy-celebrate.json`. The SVG geometry to port lives in `Buddy.dc.html` and `Mark.dc.html`.
- To change the canvas: `read_file`/`list_files` on the slug, edit, `publish_files` (patch). Don't create a new canvas.

## 2. Decisions (and why)

**Mascot, not just icons.** Illustrations help where they mark a state and come with words and one next step; not as decoration (SAP Fiori UX illustrations; Smashing, empty states in onboarding). Duolingo designed its owl for animation from the start and reported ~5% more sessions after its illustrated redesign (company figure). "Buddy" is in the product's name.

**Where Buddy appears** (and only there): empty states, waiting, done. Never on lists, forms or Home's working cards.

| Mood | Where |
|---|---|
| Hello (wave) | Welcome slides, sign-in |
| Ready (idle, blinks) | Loading screens (replaces the pulsing "S" in `AppShell`), sidebar logo |
| Day off (sleep) | No shifts coming up, a week with nothing on, nobody sharing yet |
| Reading (think) | Scan, while a photo is read |
| Heads-up (worried) | Overlap / can't get there in time ("Needs a look") |
| Done (celebrate) | Getting started finished, every hour added, first week saved |

**Format: inline SVG + CSS animation in a React component.** Measured on 2026-12-17 (npm, gzip -9):

| | Download | Themes | Interaction |
|---|---|---|---|
| SVG + CSS (chosen) | 0 KB player, ~3 KB in page | Uses theme CSS variables: all 17 themes × light/dark | Eyes follow pointer, tap bounces, mood per app state |
| Lottie (lottie-web light) | 45 KB player + ~1 KB file (gz) | Colours fixed in the JSON | Play/pause/seek |
| Rive (@rive-app/canvas-lite) | ~500 KB (129 KB JS + 375 KB WASM) | Needs runtime recolouring | Rich state machines, but `.riv` files need Rive's editor |

Lottie stays an option for a future elaborate one-off scene. Rive lost on weight and tooling.

**Colours:** Buddy's body `var(--primary)`, face `var(--background)`, features `var(--foreground)`, cheeks/confetti `var(--warning)`, `var(--info)`, `var(--destructive)`, z's/dots `var(--muted-foreground)`. The app icon/favicon is a fixed asset in Sunsama Focus green `#527558` on `#f4f1ea`.

**Motion rules:** CSS keyframes only; everything stops under `prefers-reduced-motion: reduce` (Buddy then shows its finished pose); no motion on keyboard actions or busy surfaces.

**Icon directions** (step 2 pending): A Stopwatch buddy (recommended: the icon and the mascot are one character), B Shift loop, C Calendar check.

## 3. Build plan (step 3, once the icon is picked)

1. `src/components/Buddy.tsx`: the SVG from `docs/design/buddy/Buddy.dc.html`, props `mood`, `size`, `interactive`; `aria-hidden` unless it carries meaning; reduced-motion respected.
2. Use it: `EmptyState` gets an optional `buddy` mood (Home "No shifts coming up", Sharing "Nobody is sharing…", Jobs/Shifts empty); `AppShell` loading; `ScanSheet` while reading; `GettingStarted` done moment; Welcome slides.
3. Icon: favicon (`src/app/icon.svg` / `apple-icon`), sidebar logo + wordmark, PWA icons if any (check the Next 16 docs in `node_modules/next/dist/docs/` for app icons first).
4. e2e: Buddy renders in each place, nothing overflows (`inspect.mjs`), still under reduced motion, follows a dark theme.
5. Run typecheck, lint, build, `npm run test:e2e`; commit on `dev`; screenshots to Mann; no push until he says.
