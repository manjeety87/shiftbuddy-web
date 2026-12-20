# Website mockup (Phase 1 of docs/WEBSITE_PLAN.md)

Two pages in one file: home, and `#schedule-scanner`. For looking at, not for shipping; Phase 2 builds the real pages in `src/app/(marketing)`.

- `index.html`, `site.css`, `site.js`: the mockup. Open `index.html` in a browser.
- `make-shots.mjs`: takes the app pictures from a made-up person's week on the local site (deletes its account after).
- `check.mjs`: sideways scroll, cut-off text, contrast, headings, alt text, links. Run it after a change.
- `img/`: WebP pictures, light and dark. Crops: `-crop` in cwebp trims the panel edges.
