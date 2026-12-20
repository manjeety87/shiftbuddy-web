# ShiftBuddy marketing website: plan

Written 2026-12-14 from a research doc made in claude.ai. Goal: get real users. Team (manager) features come later, after the web app is live and this website has launched.

Work in phases and stop for review after each phase. Do not invent the domain, prices, user counts, ratings or testimonials. Use the placeholder `YOUR-DOMAIN` until the real domain is given.

## 0. Status and log (update this at the end of every phase)

This file is the single source of truth for the website work. The backend half is `../shiftbuddy-api/docs/WEBSITE_PLAN_BACKEND.md`; it follows this file. If they disagree, this file wins and the other one gets fixed. The copy in claude.ai is only a snapshot from 2026-12-14.

| Phase | Status |
| --- | --- |
| 0. Decisions | Done (2026-12-14) |
| 1. Mockup | Done, approved by Mann (2026-12-20) |
| 2. Foundation (web and backend waitlist) | Done, approved by Mann (2026-12-20) |
| 3a. First pages | Not started |
| 3b. Feature pages | Not started |
| 4. Launch | Not started |
| 5. Growth | Not started |

Log, newest first (date, what changed, what is next):

- 2026-12-20: Phase 2 approved and released (web 70c1362, api 143caaa). `MARKETING_OPEN=true` is set in the `shiftbuddy-web` Vercel project only, which builds from `main` like production, so the website is visible on the dev copy while production still redirects. The waitlist table is on `shiftbuddy_dev`; production waits for Mann's migration. Next: Phase 3a, after the Home page's bottom row is redesigned.

- 2026-12-20: Phase 2 built in both repos, not committed. Eight near-empty public pages, the website's own layout, robots, sitemap, page metadata, and `POST /api/waitlist`. Decisions made on the way:
  - **Two outer frames.** `src/app/(marketing)` and `src/app/(product)` (which now holds `(app)` and `(auth)`) each have their own root layout, so the website never loads the app's session code.
  - **A switch.** `MARKETING_OPEN=true` shows the website. Without it every public address goes to the app as before, so unfinished pages can ship. Set it on the dev copy to look; leave it unset on production until launch.
  - **Search engines** are let in only where `MARKETING_OPEN` and `NEXT_PUBLIC_SITE_URL` are both set. A page also needs a `ready` date in `src/lib/site.ts`, set by hand when its content is finished, to lose its noindex and join the sitemap.
  - `robots.txt` closes only `/api/` (section 5, point 5), and Get started doesn't wake the backend (section 5, point 6).
  - The waitlist allows 60 sign-ups an hour per counter, not 5: behind the web app's proxy one counter may stand for many visitors.
  - Next: Mann reviews, then Phase 3a (the real content, the waitlist form, share images).
- 2026-12-19: scanner problems 5.15 and 5.16 fixed on dev. The mockup now says a clashing shift is asked about, not left out, with new review pictures. Gemini's free tier is 20 requests a day per model, so billing is needed before the site brings people in. Next: Mann reviews the look, then Phase 2.
- 2026-12-19: Phase 1 mockup built: home and schedule scanner, light and dark, with real app screens of a sample week (`docs/design/website/`). Two pages in one file, since the private preview link supports that for certain. Research changed the pitch:
  - Many App Store apps now scan a schedule photo (SnapShift, ShiftSnap, Shift to Calendar, PicSche), so home leads with all your jobs together: clashes, leave times, pay. Scanning is one of three proofs.
  - Text stays on the same side in the proof blocks (NN/g: zigzag layouts scan slower). Short, plain words (Unbounce: grade 5 to 7 converts best; a correlation).
  - Open before launch: is billing on for the production Gemini key (Google may use and review content sent through unpaid use; needed for `/privacy`); Transitous (leave times) is for non-commercial use only, so charging money needs another provider; the domain; pricing.
  - Next: Mann reviews the look, then Phase 2.
- 2026-12-14: plan written, decisions confirmed, both repos got `CLAUDE.md` and plan files. Next: Phase 1, the mockup.

### Future plans (parking lot)

Not scheduled. Move an item into a phase only when the owner decides.

- Teams (manager features): planned after the web app is live and this site has launched. Details in section 8.
- Mobile app: not published yet. Show store badges only after it is.
- Domain and brand name: to be chosen before launch; must suit both workers and managers.

## 1. Repo facts (read first; these override the research where they differ)

- Next.js 16 (`^16.4.3`), React 19, Tailwind 4. `AGENTS.md` warns that this Next.js has breaking changes: read the matching guide in `node_modules/next/dist/docs/` before writing code. Do not edit `AGENTS.md`; `next dev` rewrites it.
- App routes live in the `(app)` route group: `/home`, `/calendar`, `/jobs`, `/shifts`, `/timesheet`, `/settings`, `/sharing`, `/admin`. Auth routes live in `(auth)`: `/login`, `/register`, `/forgot-password`. API routes are in `src/app/api`.
- There is no `/app` URL prefix and no `/signup`; sign-up is `/register`. Do not rename app URLs for SEO.
- `/` is the landing page, `src/app/(marketing)/page.tsx` (until Phase 2 it redirected to `/home`).
- `src/proxy.ts` (Next's former middleware) sends every signed-out visitor on a non-auth page to `/login`, and signed-in visitors off the auth pages to `/home`. Public marketing pages must be added to an allow-list there, or visitors will be redirected away. Its matcher already skips any path with a file extension, so `robots.txt`, `sitemap.xml` and images pass through.
- The backend is on the Render free tier and sleeps (about 50 seconds to wake). Marketing pages must never call it. The app already has a wake-up banner and warm-up logic; reuse it, do not rebuild it.
- Tests: `npm run test:e2e` runs the Playwright scripts in `e2e/`.
- `next.config.ts` has `cacheComponents: true`. Marketing pages must be prerendered: no `cookies()` or `headers()` reads outside a Suspense boundary, and fixed date strings (not `new Date()`) in `sitemap.ts`. Check the route table from `next build`.
- The browser only talks to this site: `next.config.ts` rewrites `/api/*` to the backend (`API_URL`), which keeps the refresh cookie first-party. Use the existing helpers in `src/lib/api.ts` and `src/lib/wake.ts` for any API call.
- The backend is a separate repo, `../shiftbuddy-api`. Work that needs it is listed in section 11. Do not edit the other repo from this session without asking. Also run `npm run typecheck`, `npm run lint` and `npm run build` before finishing a phase.

## 2. Confirmed decisions

| Decision | Pick |
| --- | --- |
| Goal | Real users, with Teams added later |
| Scope | Full page set in two steps: first home, pricing, FAQ, privacy, terms; then four feature pages |
| Domain | Buy one before launch; fits both workers and managers |
| Pricing wording | "Free during early access"; decide Teams pricing when Teams exists |
| Mobile badges | None. "Web app now, mobile coming" with an email waitlist |
| Teams page | Reserve `/teams` as a coming-soon page with a waitlist; link from the footer only |
| Layout | Same Next.js project; public pages in a new `(marketing)` route group, app kept apart |
| AI crawlers | Allow |
| First step | Mockup of the home page and one feature page, then the foundation |

## 3. Audience and positioning

ShiftBuddy is a personal shift tracker for employees, especially people with more than one job. Today it is not a tool for managers. Closest competitors are Supershift, MyShiftPlanner and ShiftLife; the manager tools (7shifts, When I Work, Homebase) become competitors when Teams launches.

What ShiftBuddy combines: photo-to-shifts scanning (Gemini OCR), several jobs colour-coded in one calendar with clash alerts, pay summary, leave-by and "Arrive By" transit times, an AI assistant, themes and dark mode, web plus mobile on one account.

Visitors are retail, restaurant, healthcare and warehouse workers on phones. Pages must load fast on mobile and explain the app in 5 seconds.

Employee-app sites are short: one promise, screenshots, a free versus Pro split, a FAQ. Copy that, plus: one headline and one main button above the fold, a "built for" trade section (these double as search pages), a FAQ, a pricing page.

Do not copy: logo rows, award badges, "150,000 businesses" numbers. ShiftBuddy has 2 users. Fake proof breaks trust and Google's structured data rules.

## 4. Pages

Launch pages, each with one job and one search topic. Search phrases are guesses to verify in Search Console.

| Page | URL | Job | Starting search topic |
| --- | --- | --- | --- |
| Home | `/` | Explain in 5 seconds, get a sign-up | shift work calendar app |
| Features | `/features` | Overview linking to four pages | work schedule app |
| Schedule scanner | `/features/schedule-scanner` | Photo to shifts | scan work schedule to calendar |
| Multiple jobs | `/features/multiple-jobs` | Colour-coded jobs, clash alerts | work schedule app for two jobs |
| Pay tracking | `/features/pay-tracking` | Hours and pay per period | shift pay calculator |
| Commute planner | `/features/commute-planner` | Leave-by and Arrive By times | |
| Pricing | `/pricing` | What is free and what is not | |
| FAQ | `/faq` | Pricing, privacy, platforms, data | |
| Privacy, Terms, Contact | `/privacy`, `/terms`, `/contact` | Trust; required for Google and Apple sign-in | |
| Teams (coming soon) | `/teams` | Waitlist only, no features or prices | |

Later: trade pages (`/for/retail-workers`, `/for/restaurant-workers`, `/for/healthcare-shift-workers`), fair comparison pages (ShiftBuddy vs Supershift), a blog answering shift-worker questions.

Home page, top to bottom: header (logo, Features, Pricing, FAQ, Log in, Get started); hero "Every shift from every job, in one place." with one line, one button and a real screenshot; three proof blocks with screenshots (scan, clashes, leave-by times); how it works in three steps; feature grid; who it is for; FAQ with five questions; final button; footer. Add a small "Managing a team?" strip linking to `/teams`.

Show: real screenshots in light and dark; what is free today; what happens to a scanned schedule (sent to Google's Gemini to read, and how long it is kept; write this plainly on `/privacy` and in the FAQ); an always-visible Log in link.

Do not show: user counts, testimonials, ratings, awards; store badges; team or manager features as if they exist; any wait on the Render backend.

## 5. How the site and the app connect (adapted to this repo)

1. Add a `(marketing)` route group with its own layout (header, footer). Replace the redirect in `src/app/page.tsx` with the real home page. (Done in Phase 2; the app's groups moved into `(product)`, each side with its own root layout.)
2. In `src/proxy.ts`, add a public-path allow-list (`/`, `/features`, `/pricing`, `/faq`, `/privacy`, `/terms`, `/contact`, `/teams` and their children) that skips the sign-in redirect. (The rules are in `src/lib/routeAccess.ts`, and apply only while `MARKETING_OPEN` is on.) Keep the existing rule that a signed-in visitor opening `/` goes to `/home`.
3. Marketing pages are static: no calls to the backend, and no `cookies()` or `headers()` reads in their code, which would make them dynamic. Check the route table printed by `next build`: they must show as static.
4. The header always shows Log in and Get started. The proxy redirect already handles signed-in visitors, so the header needs no session check.
5. Keep app URLs as they are. `robots: { index: false, follow: false }` is in the `(product)` layout, which covers the app and the sign-in pages. `robots.txt` disallows only `/api/`: a crawler that may not open a page never sees its noindex, and the app's pages send visitors to `/login` anyway.
6. Get started sends no warm-up request: the website makes no backend calls except the waitlist. The sign-up page wakes the server as soon as it opens.
7. Share colours, fonts, logo and theme tokens with the app.
8. If the app ever moves to an `app.` subdomain, public URLs stay the same. Only cookie and login settings change.

## 6. Design direction

Calm, fast sibling of the app: light by default, dark mode follows the system, one accent colour from the app's default theme. The app already has low-stimulus palettes and a bento-grid dashboard; reuse both.

- Hero: text left, real phone screenshot right; on mobile the text first. Best thing to show: a photo of a paper schedule next to the resulting colour-coded week.
- Features: a bento grid of 4 to 6 tiles (scanner, multiple jobs, pay, leave-by times, AI assistant, themes).
- Type: one font family via `next/font` (self-hosted), two weights; hero heading about 32 px on phones, 48 to 56 px on desktop.
- Layout: mobile first, content width about 1120 px, generous spacing, one primary button per section.
- Motion: almost none. No autoplay video. Respect reduced motion.
- Images: AVIF or WebP through `next/image` with fixed width and height; hero image first, the rest lazy.
- Accessibility: AA contrast, visible focus rings, alt text on every screenshot.
- Copy voice: plain words, short sentences, "you" and "your shifts". No manager language such as "workforce" or "labour cost".
- Speed targets at the 75th percentile on a mid-range phone: LCP 2.5 s or less, INP 200 ms or less, CLS 0.1 or less.

## 7. SEO plan

| Area | What to do |
| --- | --- |
| Rendering | Every marketing page is static HTML built at deploy time |
| sitemap.xml | `src/app/sitemap.ts`; only live, indexable, canonical pages; real `lastModified` dates changed by hand when a page's content really changes; no priority or changefreq (Google ignores them) |
| robots.txt | `src/app/robots.ts`; allow everything except `/api/` (section 5, point 5); include the Sitemap line once there is a domain; check the live file after every deploy |
| Canonical and host | One canonical URL per page; one host (www or bare) with a redirect for the other; HTTPS only |
| Metadata | Unique title and description per page (description under about 160 characters); one H1 per page; `lang="en-CA"` |
| Social previews | Open Graph and Twitter card tags with a 1200 by 630 image per page |
| Structured data | Organization, WebSite and BreadcrumbList now |
| Not now | FAQPage markup (Google removed FAQ rich results on May 7, 2026). SoftwareApplication markup needs a rating or review, so add it only when real reviews exist |
| Preview builds | Vercel preview and staging URLs must be noindex: `next.config.ts` sends `X-Robots-Tag: noindex` wherever the site isn't open with a domain |
| Domain | Custom domain, verified in Google Search Console; submit the sitemap; also Bing Webmaster Tools |
| Optional | `llms.txt` listing key pages (no evidence it affects Google ranking); Vercel Web Analytics and Speed Insights |

Sketch of `src/app/sitemap.ts` (set `NEXT_PUBLIC_SITE_URL` or a constant; never use `new Date()` for lastModified):

```ts
import type { MetadataRoute } from 'next'
const base = 'https://YOUR-DOMAIN'
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${base}/`, lastModified: '2026-12-20' },
    { url: `${base}/features`, lastModified: '2026-12-20' },
    { url: `${base}/pricing`, lastModified: '2026-12-20' },
  ]
}
```

Sketch of `src/app/robots.ts`:

```ts
import type { MetadataRoute } from 'next'
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{
      userAgent: '*',
      allow: '/',
      disallow: '/api/',
    }],
    sitemap: 'https://YOUR-DOMAIN/sitemap.xml',
  }
}
```

Expectation: a new domain with no links takes weeks to months to appear. Supershift and MyShiftPlanner own the short searches. Early wins are specific phrases (scanning a schedule photo into a calendar) and the brand name. Links from a Product Hunt launch, shift-work communities, GitHub and LinkedIn help more than extra on-page tweaks.

## 8. Teams (manager features) later

Teams means a manager builds the schedule and staff see it in ShiftBuddy. It needs its own pages, not a rewrite of the worker site.

| | Personal (now) | Teams (later) |
| --- | --- | --- |
| Reader | A worker, often with two or more jobs | A manager or owner of a small team |
| Main button | Get started free | A free trial or a demo |
| Pricing page | Free during early access | Per user or per location |
| Extra pages | Four feature pages, trade pages | Industry pages, integrations, comparisons with 7shifts, Homebase, When I Work |

Prepare now:
1. One brand, one domain, one login. Worker and manager are roles inside the app.
2. Reserve `/teams` as a coming-soon page with an email waitlist. No features, no price.
3. Keep the home page worker-first, with only a small "Managing a team?" strip.
4. When Teams launches, add a separate Teams home, trial button, pricing, industry pages and comparison pages as their own URLs, and extend the privacy policy and terms, because manager and staff data are new.

Idea to test, not a promise: a manager's published schedule appears in each employee's ShiftBuddy with no scanning.

## 9. Phases

| Phase | What gets done | Done when |
| --- | --- | --- |
| 0. Decisions | Section 2 | Done |
| 1. Mockup | Clickable mockup of the home page and one feature page, light and dark | The owner approves the look |
| 2. Foundation | `(marketing)` group and layout, proxy allow-list, design tokens, `robots.ts`, `sitemap.ts`, metadata helper, Organization and WebSite markup, noindex on `(app)` and `(auth)`; backend: waitlist endpoint in `shiftbuddy-api` (section 11) | Empty pages build as static, sitemap and robots output is correct, signed-in redirect still works, `POST /api/waitlist` passes its tests |
| 3a. First pages | Home, pricing, FAQ, privacy, terms, contact, `/teams` page with the waitlist form | Each page has a unique title, one H1 and real content |
| 3b. Feature pages | The four `/features/*` pages, real screenshots, Open Graph images, `/admin/waitlist` page | Same as 3a |
| 4. Launch | Custom domain, Search Console and Bing, sitemap submitted, analytics, mobile and speed check, noindex on previews | Home page indexed; speed targets met on a phone |
| 5. Growth | Trade pages, comparison pages, blog, Product Hunt and community posts | Ongoing |

The owner provides: the domain, real screenshots in light and dark, the pricing decision, and a read-through of the privacy text so it matches what the app does (email, location, schedule images sent to Gemini).

Add e2e checks to `e2e/`: `/` loads without the backend; `/home` still redirects a signed-out visitor to `/login`; a signed-in visitor opening `/` lands on `/home`; `/sitemap.xml` and `/robots.txt` return the expected content; app and auth pages carry noindex.

## 10. Done when (both repos)

- The home page is indexed by Google, and the speed targets in section 6 are met on a phone.
- `sitemap.xml` and `robots.txt` are live on the real domain and the sitemap is submitted.
- The waitlist works end to end on production: the form, the API, and the owner's `/admin/waitlist` view.
- The privacy page matches what the app and the API really store.
- Web: `npm run typecheck`, `npm run lint`, `npm run build` and `npm run test:e2e` pass. API: `npm test` and `npm run docs:check` pass.
- No fake proof anywhere on the site, and no store badge for an unpublished app.

## 11. Backend and cross-repo work (shiftbuddy-api)

The API is in `../shiftbuddy-api` (Express 5, Prisma 6, PostgreSQL on Render). Its instructions are in that repo's `CLAUDE.md` and `docs/WEBSITE_PLAN_BACKEND.md`. The website is not finished until both repos are done.

| Need | This repo (frontend) | `shiftbuddy-api` (backend) | Phase |
| --- | --- | --- | --- |
| Waitlist for `/teams` and "mobile coming" | Form component posting to `/api/waitlist` with the existing API and wake helpers; hidden honeypot field named `website`; success and error states; no store of the email in the browser | `WaitlistEntry` table and migration, `POST /api/waitlist`, per-IP rate limit, validation, OpenAPI entry, tests | Backend in phase 2, form in phase 3a |
| Owner sees sign-ups | `/admin/waitlist` page in the `(app)` group | `GET /api/admin/waitlist`, new `waitlist:read` permission | Phase 3b or later |
| Custom domain | Vercel domain, redirect from the vercel.app address, `NEXT_PUBLIC_SITE_URL`, `YOUR-DOMAIN` replaced everywhere | `WEB_APP_URL` and `CORS_ORIGIN` on Render, Google and Apple sign-in domains, email sender domain | Phase 4 |
| Waking server | Reuse `src/lib/wake.ts`; marketing pages never wait on it | `/health` already exists | Phase 2 |
| Privacy text | Matches what is really stored: account emails, waitlist emails, schedule images sent to Gemini | Confirm what the API stores and for how long | Phase 3a |
| Tests | e2e: form submit, honeypot, success and error states | `npm test` and `npm run docs:check` | Every phase |

Rules:
1. Marketing pages stay static. The only API call from them is the waitlist submit, and only when the visitor presses the button.
2. Never run a production migration from Claude Code. The owner runs `npx prisma migrate deploy` with the direct database URL himself.
3. Changing the domain signs everyone out once, because the refresh cookie belongs to the old address. Do it before real users arrive.

## 12. Sources

- Google, sitemaps: https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap
- Next.js sitemap.xml: https://nextjs.org/docs/app/api-reference/file-conventions/metadata/sitemap
- Google, SoftwareApplication structured data: https://developers.google.com/search/docs/appearance/structured-data/software-app
- Google, FAQ rich results (removed): https://developers.google.com/search/docs/appearance/structured-data/faqpage
- Core Web Vitals thresholds: https://web.dev/articles/vitals
- SaaS technical SEO audit: https://seomator.com/blog/technical-seo-for-saas
- Competitor sites: https://supershift.app/, https://joinhomebase.com/, https://wheniwork.com/, https://www.7shifts.com/
