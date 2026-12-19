# Buddy: ShiftBuddy's icon, mascot and illustrations

Plan and decisions so any session can carry on. Read this whole file before working on it.

## 0. Status and log

| Step | What | Status |
|---|---|---|
| 1 | Research + design canvas (icon directions, Buddy's moods, in-app screens, Lottie vs SVG) | ✅ 2026-12-17 |
| 2 | Mann picks: icon direction (A, B or C), keep Buddy, which moods | ✅ 2026-12-18: icon **A (Stopwatch buddy)**, in-app board approved |
| 3 | Build in the app, locally on `dev` (component, empty states, loading, Scan, Getting started done, icon/favicon) | ✅ 2026-12-18 |
| 4 | Screenshots to Mann; push only when he says (see the UI-changes-local-first rule) | ✅ 2026-12-18: live on main (`42e5494`); phone picker fix `c3fa962` on 2026-12-19 |

- 2026-12-17: researched formats and illustration use; built the design canvas (link below). Recommended icon A (Stopwatch buddy) and SVG + CSS for Buddy. Installing the Lottie skills (`diffusionstudio/lottie@text-to-lottie`, `lottiefiles/motion-design-skill@motion-design`) was blocked; the Lottie file was written as code instead.
- 2026-12-18: Mann approved board 3 (Buddy in the app: Home empty "Day off", "You're all set" with "Done", Scan "Reading"). Next: ask him for the icon direction, then step 3.
- 2026-12-18: Mann picked icon A. Built step 3 locally (not committed): `Buddy.tsx`, `BuddyMark.tsx`, `sb-*` keyframes in `globals.css`; Buddy on Home/Shifts "No shifts coming up" (sleep), Jobs "Add your first job" (wave), Sharing "Nobody is sharing" (sleep), loading screen (idle), Scan while reading (think), first welcome slide (wave), "You're all set" once (celebrate); sidebar logo is the mark; new `icon.svg`, `favicon.ico`, `apple-icon.png`. New `e2e/buddy.mjs` (22 checks) in `npm run test:e2e`. Next: Mann reviews screenshots; then commit on `dev`, no push until he says.
- 2026-12-18: Mann asked for Buddy on failures too, and the new logo everywhere. Worried Buddy in `LoadError` (all load failures), Scan read failed / nothing found (with Try Again), 404, crash page. Old "S" replaced on sign-in/register (two spots), 404 and the "message" Home card style; a project-wide search finds no other "S" logo, and the backend's emails have none. Worried brows fixed (looked angry). `e2e/buddy.mjs` now 27 checks. Next: Mann checks, then commit on `dev` and take it to the main branch.
- 2026-12-18: Mann: the idle loading Buddy "looks like just an image", and the placeholder rows could have Buddy too. New `loading` mood (sweep ring, hop, glance); startup screen and every `SkeletonRows` past 1 s. His ideas for a Buddy picker in Settings and calling the assistant Buddy are in section 4 for later. Also panels can't be closed by accident while work is on its way (BACKLOG 5.10).
- 2026-12-18: 15 Buddy looks and 5 loading styles in Settings › Customize; happy Buddy on "No missed shifts", Buddy on every empty state (section 5). Found a backend sign-out race while testing (BACKLOG 5.14); fixed in `../shiftbuddy-api` with Mann's OK. The tab's icon now follows the theme.
- 2026-12-19: on a phone, the Buddy and card pickers slid sideways at the last chips (`scrollIntoView` scrolled the panel too). Fixed with `lib/scrollWithin.ts` and panels that can't be scrolled sideways (`overflow: clip`); the layout checker now flags anything slid sideways, and both pickers are tapped through every chip in e2e. Pushes to staging/main now go through `npm run verify` (pre-push hook).
- 2026-12-19: Mann asked for the section 4 ideas. Built locally: "Ask Buddy", the look on the account, and Buddy on clashes (section 6). Next: Mann checks the look; the migration runs before the API deploys; push when he says.

## 1. The design canvas (saved in Claude)

- Link: https://claude.ai/artifact/HcSCgowVJ6qVe5YCp8Jmar (slug `8684c80f-06fe-4a84-a151-cf9953b74a93`, private to Mann)
- Boards: `Main` (1 · three icon directions), `Mascot` (2 · six moods, theme + light/dark switcher, interactive), `InApp` (3 · phone screens, **approved**), `Lottie` (4 · same animation as Lottie JSON vs SVG + CSS). Components: `Mark` (the icon, props `concept` a|b|c, `size`), `Buddy` (props `mood`, `size`).
- A copy of every board's source is in `docs/design/buddy/` (`.dc.html` files), plus the Lottie generator `make-buddy-lottie.mjs` and its output `buddy-celebrate.json`. The SVG geometry to port lives in `Buddy.dc.html` and `Mark.dc.html`.
- To change the canvas: `read_file`/`list_files` on the slug, edit, `publish_files` (patch). Don't create a new canvas.

## 2. Decisions (and why)

**Loading (decided 2026-12-18).** Nothing extra under 1 s, so quick loads never flash (Nielsen, UX Tigers "progress indicators": no indicator until ~1 s, then keep it ≥ 0.5 s); placeholder rows stay as the page's shape (NN/g, skeleton screens: for waits under 10 s); past several seconds, words say what's happening. Buddy is laid over the rows (absolute), so nothing moves when it appears or when the data lands. A sweep ring because a still face reads as a picture, not as "working".

**Failures (decided 2026-12-18).** A picture on an error helps on 404s, empty states and major failures, not on every error (Mobbin, error message UI); never without the message, and dropped when the space is too small to read it (SAP Fiori, illustrated message); always with a way forward like Try again (Adobe Spectrum, writing for errors); GitHub's Octocat on its 404/500 pages is the known example (UX Magazine, "the evolution of fail pets"). So: worried Buddy + the message + Try Again; not on the wake-up pill or the assistant's one-line status (too small). The worried brows were drawn sloping down to the middle, which reads as angry at small sizes; fixed to inner-raised (sorry).

**Mascot, not just icons.** Illustrations help where they mark a state and come with words and one next step; not as decoration (SAP Fiori UX illustrations; Smashing, empty states in onboarding). Duolingo designed its owl for animation from the start and reported ~5% more sessions after its illustrated redesign (company figure). "Buddy" is in the product's name.

**Where Buddy appears** (and only there): empty states, waiting, done, and (added 2026-12-18, Mann's ask) bigger failures. Never on lists, forms or Home's working cards, and never on inline form errors (wrong password, a missing field): those are frequent and often the person's own slip, so a face there reads as noise or as mocking.

| Mood | Where |
|---|---|
| Hello (wave) | Welcome slides, sign-in |
| Loading (added 2026-12-18) | The first screen while the session is checked ("Getting your shifts…" after 1 s, "Still loading…" after 6 s), and any list's placeholder rows still loading after 1 s (small, laid over the rows). A sweep goes round Buddy like a running stopwatch, it hops and glances left and right: Mann found the still idle Buddy "looks like just an image" |
| Ready (idle, blinks) | Kept for later; the sidebar logo is the mark |
| Day off (sleep) | No shifts coming up, a week with nothing on, nobody sharing yet |
| Reading (think) | Scan, while a photo is read |
| Heads-up (worried) | Something failed, with a way forward: the shared "couldn't load" box (`LoadError`, ~26 places incl. "Can't reach ShiftBuddy" and the page/sign-in error screens), Scan read failed or found nothing ("Sorry, that didn't work" + Try Again), the 404 page, the crash page (`global-error`, a still inline copy). Later: overlap / can't get there in time ("Needs a look") |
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

**Icon directions:** A Stopwatch buddy (**picked 2026-12-18**: the icon and the mascot are one character), B Shift loop, C Calendar check.

**Icon files (decided 2026-12-18).** The common modern set: `src/app/icon.svg` (sharp at any size), `favicon.ico` for old browsers and crawlers that still ask for `/favicon.ico`, and a 180×180 `apple-icon.png` with a solid square background (transparent corners look broken on iOS). Sources: Evil Martians, "How to Favicon in 2021: six files that fit most needs"; specification.website, favicons; Next 16 `app-icons.md`. The ICO's 16 px slot uses a simpler drawing (`docs/design/buddy/favicon-16.svg`: bigger eyes, thicker smile, no tick mark), because the full face turns into a smudge at 16 px; 32 and 48 px use the full drawing. No web manifest yet, so no 192/512 PNGs; add them with a manifest if the app becomes installable.

**In the app the mark follows the theme** (`BuddyMark`: primary square, page-coloured face, ink features), like Buddy. The favicon stays fixed green.

**Scan has no progress bar.** The board drew one at 62%, but the server gives no progress, so a bar would be made up. Buddy thinking and "This can take up to a minute" stand in for it.

**"You're all set" shows once**, and only on a browser that saw the checklist unfinished (preference `guideProgress`: none → started → celebrated), so people who finished before this existed never get a surprise card.

## 3. Build plan (step 3, once the icon is picked)

1. `src/components/Buddy.tsx`: the SVG from `docs/design/buddy/Buddy.dc.html`, props `mood`, `size`, `interactive`; `aria-hidden` unless it carries meaning; reduced-motion respected.
2. Use it: `EmptyState` gets an optional `buddy` mood (Home "No shifts coming up", Sharing "Nobody is sharing…", Jobs/Shifts empty); `AppShell` loading; `ScanSheet` while reading; `GettingStarted` done moment; Welcome slides.
3. Icon: favicon (`src/app/icon.svg` / `apple-icon`), sidebar logo + wordmark, PWA icons if any (check the Next 16 docs in `node_modules/next/dist/docs/` for app icons first).
4. e2e: Buddy renders in each place, nothing overflows (`inspect.mjs`), still under reduced motion, follows a dark theme.
5. Run typecheck, lint, build, `npm run test:e2e`; commit on `dev`; screenshots to Mann; no push until he says.

## 4. Ideas for later (not planned yet)

Mann's thoughts, 2026-12-18. Not scheduled: each needs research → decide → cross-question before it's built.

- **Make Buddy yours: built 2026-12-18 (see section 5).** Saved on the account since 2026-12-19 (section 6); the phone app still has to read it. Still open: a name for Buddy; whether the phone app's icon follows (iOS/Android allow alternate icons; the web favicon can't).
- **The assistant is Buddy: built 2026-12-19 (section 6).** The idea was: call the assistant "Buddy" ("Ask Buddy"), with Buddy's face on its button and in its replies, and moods for its states (think while answering, worried when it couldn't do something, celebrate when shifts were added). Questions: keep the mic icon recognisable on the phone button; the voice and the replies should sound like the same character; what the mobile app does.
- **More states to cover: clashes and the assistant's first screen built 2026-12-19.** Was: overlap / can't-get-there-in-time ("Needs a look", worried); the week with nothing on; the assistant's empty first screen (wave).

## 5. Buddy's looks and loading styles (built 2026-12-18)

Mann's ask: like the 21 card styles, let people pick Buddy, with the moods kept the same, and give loading some options too ("so we also get ideas from it").

- **15 looks** (`src/components/buddy/styles.tsx`): Stopwatch (default), Alarm clock, Pocket watch, Wristwatch, Calendar, Coffee mug, Robot, Sprout, Cat, Bear, Bunny, Night owl, Chef, Hard hat, Headphones. The trade ones match who uses the app (kitchens, warehouses, night shifts).
- **One face for all.** Buddy.tsx draws the eyes, mouth and every mood on a face plate at (60, 66); a look is only a body (`back`, `body` with the plate, `front`). So each mood is the same in every look, and a new look is a few shapes, not seven drawings.
- **5 loading styles:** Sweep (default: a ring goes round), Look around (only the eyes, the one Mann liked), Dots, Rock, Bounce (with a shadow). The eyes glance in all of them.
- **New mood `happy`** (closed smiling eyes, smile): "No missed shifts this year". Calm `idle` on "No past shifts"; `wave` on the timesheet's "Add a job first". Every `EmptyState` now has Buddy.
- **Picked in Settings › Customize › Buddy** (`BuddySheet`, same pattern as the card picker: a list or phone chips with a swipe, all 7 moods live in the look, the loading chips under them; Save/Cancel). Saved on the account since 2026-12-19, with a copy in this browser (section 6).
- **The brand stays the stopwatch:** app icon, favicon, sidebar and sign-in logo, crash page. Only Buddy in the app changes.
- **The tab's icon follows the theme** (Mann, 2026-12-18; `ThemeFavicon`): on load and on every theme or light/dark change, the mark is redrawn in the theme's colours and swapped into the page's `rel="icon"` links. Chrome, Edge and Firefox show it; Safari doesn't redraw a swapped icon (Apple Discussions thread 256230350), so it keeps the green file, as do bookmarks, search results and the phone home-screen icon (`apple-icon.png`). Sources: web.dev "Building an adaptive favicon", CSS-Tricks on SVG favicons.
- Cross-questioned: 15 looks risk the character getting lost; kept because the face and colours never change, and the default stays the brand. If people mostly keep the default, cut the list later, like the card styles.

## 6. Ask Buddy, and the look on the account (built 2026-12-19)

- **"Ask Buddy"** on the sidebar and the phone button; the panel's title is "Buddy"; it introduces itself ("Hi, I'm Buddy"). The prompt says its name too, and that it is an AI if asked (moderate anthropomorphism helps trust, pretending to be a person doesn't: AI & Society 2025, s00146-025-02438-z; Ada, "Design your bot's persona": a mascot picture helps people remember the bot).
- **The mic stays recognisable:** the phone button is Buddy's face with a small mic badge. The face is still there (no animation): it sits over every page.
- **One Buddy at a time in the panel.** No messages: a big one waving. After that a small one in the header: thinking, worried after a failure, celebrating for 2.6 s after shifts, hours or a job are added (not after a removal), else calm. While listening the header turns the accent colour, which is Buddy's own, so the voice bars show instead.
- **Clashes:** worried Buddy beside what's wrong in the overlap and tight-connection panels, happy on "All clear". Not on Home's "Needs a look" row: the rule in section 2 (never on Home's working cards) stands.
- **The look is on the account** (`users.buddyLook`, `users.buddyLoading`; null = never chosen), so every device matches. Themes stay per browser (people ask Discord and Firefox to stop syncing those, since screens differ); a mascot has no such reason. The browser keeps a copy because Buddy is on the loading screen before we know who signed in, and remembers whose it is (`buddyOwner`): one person's Buddy doesn't stay for the next on a shared computer. A pick made before this moves up to the account once.
- **The API accepts any id in shape**, so a new look needs no API deploy; an app that doesn't know an id shows the stopwatch.
- **The phone app** still has to read the two fields and draw the looks (its own repo).
