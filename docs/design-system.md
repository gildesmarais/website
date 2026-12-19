# Design System Manifest

This document is the visual source of truth for the site. If you change the UI, read this first. A UI change that this file does not describe is wrong: update the file in the same change.

`scripts/visual-guardrails.mjs` asserts the rules below against the source, and `scripts/check-layout.mjs` asserts them in a browser. Fix the page, not the check; a loosened check is a design change that needs a manifest edit.

## Visual thesis

Terminal-honest, warm, quiet, one ember accent. The site reads like a well-kept dotfiles repo: plain structure, path-like navigation, markdown markers as hierarchy, and orange only where you can act or where you are. Dark only.

## Frame grammar

- **Frame.** The header is in-flow, never sticky: the `[G]` mark with "Gil Desmarais" in Mono on the left, nav paths on the right (`/about`, `/resume`, `/blog`, `/projects`, `/contact`, with an accent `/`). Below 768px the nav folds into one Menu disclosure. Content runs in one 1120px column with a page gutter (16 / 24 / 48 at the 0 / 576 / 768 breakpoints). The footer is in-flow and pinned to the bottom edge on short pages: Contact, LinkedIn, GitHub and RSS on the left, the licence and Imprint & Privacy on the right, in Mono 13 under a dashed rule.
- **No fixed chrome.** Nothing is `position: fixed` over content except the 2px progress bar and back-to-top. The only `position: sticky` elements are the post's side TOC rail (`layout-rail`, from 1024px) and the résumé section h2s (static in print; `scroll-padding-top` keeps focused links clear of them). The movie detail modal is its own route and may cover the page.
- **Hierarchy.** Page h1 is Sans 700. The block cursor after an h1 appears on the home hero and nowhere else. Section h2s carry an accent `##` marker. Labels are Mono, sentence case, with an accent `#` marker; never tracked caps.
- **Accent budget.** Orange is for links, the primary action outline, the current nav item, markers, the cursor, the focus ring and the progress bar. It never fills a surface behind text. `--on-accent` exists for the text selection only.
- **Rules.** Dividers are 1px dashed `--line`. Control borders are solid `--ctl`.
- **Lists.** Lists are real `<ul>` elements with an accent marker. No typed `- ` bullets.

## Surfaces

| Surface                      | Grammar                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Home                         | Thesis h1 with the cursor, evidence subtitle, `$ Résumé` primary, Contact secondary, 3 columns                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Résumé                       | Facts list, roles with dates in a left column, skills as grouped lines                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Projects                     | Index rows (full width), then sections on the `prose` measure                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Blog index, archive, post    | Selected picks, archive list, post with a side TOC from 1024px                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Movies                       | Dense poster grid (2 columns on phones, then 3 / 5 / 6 at 576 / 768 / 1024), 60 shown then "Show more"; filter bar of chips and one input; detail is facts first with a small poster, links as quiet Mono                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Mixes (`/mixes`, unlisted)   | Page head with a Mono count that follows the filter, then a genre `filter-bar` (single-select chips), `h2.label` "Start here" (at most three featured mixes with their one-line note, shown only there) and "More recordings" as `list-rows` newest first: title link, Mono `small` with date, kind in words, genres and duration, optional note as the row's `p`, then a decorative moodbar strip `img` (`alt=""`) when the mix has one: 8px in "More recordings"; "Start here" entries are larger (18px bold title, note in `--text`, 40px full-width strip). The playing row hides its strip. Genre chips are quiet text toggles (no boxes) The one player opens inside the selected row (`> ` marker, `aria-current="true"`): borderless accent `$ Play` / `$ Pause`, Mono time, Volume slider (hidden where `audio.volume` is read-only), "Copy link at 0:00" as borderless muted underlined text, then the seek bar. There is no download link. Dark only, noindex, in no nav, sitemap, feed or llms. Rows come from the file host's `index.json` at runtime, so loading, unreachable-host (alert plus Retry), per-recording failure and no-JS states are plain status lines |
| Contact, About, Imprint, 404 | Page head plus prose on the `prose` measure. About opens with its greeting as the h1 ("Moin, I'm Gil Desmarais", Sans 700 in `--text`, no underline or accent) and the page-head Mono `small` as its companion line (IPA and gloss), never a hidden `abbr` tooltip. The name-pronunciation button stays a real `btn`; the block cursor stays home-only                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

## Non-negotiables

- Every focus indicator is one ring: `outline: var(--ring)` with `outline-offset: var(--ring-offset)` (2px accent, 2px offset). No `outline: none`.
- Targets are at least 24px everywhere and 44px for controls.
- Text meets 4.5:1 and UI boundaries meet 3:1; `check-layout` runs axe and fails on serious or critical violations.
- Values come from tokens only: one space scale, one type scale, radius 0. Stylelint rejects raw units and colours outside `01-tokens.css`.
- Motion is colour and opacity at `--motion` (150ms) and is off under reduced motion. No transforms, shadows, blur, grain, vignette, shimmer or glow. The one transform is `scaleX` on the 2px progress bar (`04-layout.css`), which the compositor can scroll-drive; `visual-guardrails` rejects every other `transform`, plus `text-shadow`, `filter`, blend modes and gradients (a `mask-image` edge fade on a scrolling row is allowed). The skip link hides by `top`, not by transform.
- Fonts are Plex Sans 400, 400 italic, 700 and Plex Mono 400. Headings never fake bold italic or bold Mono.

## Mono role

Mono carries nav, labels, buttons, markers, dates, metadata and code. Sans carries headlines and prose.

## Tokens

All tokens live in `src/styles/partials/01-tokens.css`.

| Token            | Value     | Role                                             | Contrast                        |
| ---------------- | --------- | ------------------------------------------------ | ------------------------------- |
| `--bg`           | `#0e0c0a` | canvas                                           | n/a                             |
| `--surface`      | `#171310` | code, modal, input fill                          | n/a                             |
| `--surface-2`    | `#241e1a` | inline code, poster placeholder                  | n/a                             |
| `--text`         | `#f7f0eb` | body and headings                                | 17.3:1 on bg                    |
| `--muted`        | `#b3a69c` | secondary text, labels, dates                    | 8.2:1 on bg, 6.9:1 on surface-2 |
| `--ctl`          | `#72665e` | control borders only, never text                 | 3.5:1 on bg (UI 3:1)            |
| `--line`         | `#2e2621` | dashed dividers, decorative                      | decorative                      |
| `--accent`       | `#ff8800` | links, markers, primary outline, focus, progress | 8.2:1 on bg                     |
| `--accent-hover` | `#ffa640` | hover                                            | 10.0:1 on bg                    |
| `--on-accent`    | `#0e0c0a` | text on an accent fill (selection only)          | 8.2:1 on accent                 |

`--scrim` is the modal backdrop, derived from `--bg`.

**Type scale** (rem at a 100% root; the root grows to 112.5% at 1536): `--text-display` 64/1.05, `--text-h1` 52/1.05, `--text-h2` 24/1.2, `--text-lead` 18/1.55, `--text-body` 16/1.55 (prose 1.65), `--text-mono` 15, `--text-small` 13. h3 is lead size; h4 to h6 are body size. Letter-spacing uses `--tracking-*` only.

**Space scale:** `--space-4`, `8`, `12`, `16`, `24`, `32`, `48`, `64`, `96`.

**Shape and motion:** radius 0; `--stroke` 1px, `--stroke-strong` 2px; `--ring`, `--ring-offset`; `--motion` 150ms; `--transition-ui` is the one transition shorthand.

**Breakpoints:** 576 / 768 / 1024 / 1280 / 1536. Max-width queries use `<` so they never overlap a `>=`. Media queries stay literal.

**Seek bar** (`/mixes`): `--size-seek` (96px) is its height. The pattern is a wrapper holding the moodbar `<img>` (never inlined: the markup is remote), a `--bg` overlay at 70% opacity over the unplayed part (opacity, not a gradient or transform), a 2px `--accent` playhead and a transparent `input[type=range]` filling the box, so keyboard and ARIA are native; pointer click and drag are computed from the bar's own rect (a native range inset by its thumb width would land the playhead off the cursor). The focus ring sits on the wrapper via `:has(:focus-visible)`. Parts are ids and data attributes (`#mixes-player`, `[data-seek]`), never classes.

**Mixes controls** (`/mixes`): genre chips are borderless Mono small text toggles in `--muted`; the pressed one is `--accent` with a 2px underline (`aria-pressed`, so state is not colour-only), scoped by `#mixes-genres`, not a `filter-bar` modifier (the movie chips keep their boxes). Play and Copy in `#mixes-player` drop the border but keep the 44px `--size-tap-min` target and the shared focus ring around that box. the volume range is a labelled `input[type=range]` (0-100, step 5, `aria-valuetext` "80 percent") with a 2px `--ctl` track, a 12x20px `--accent` thumb with no radius and the shared focus ring; it is remembered in `localStorage` and hidden where `audio.volume` is read-only (iOS). "Start here" holds the featured mixes (`featured` in `index.json`, at most three, rank order) and a featured mix is never repeated in "More recordings"; the genre filter applies to both and hides Start here when no pick matches. Filter and deep link live in the URL: `?genre=<name>` and `#slug@seconds` are independent, and a `#slug` outside the active filter clears it. The playing row stays visible while filtered out. Playback is continuous with no toggle: when a mix ends, the next visible one (Start here, then More recordings) starts.

**Component geometry** (`--size-*`, poster and modal sizes) is for fixed-size parts such as controls, posters and the label column (`--size-col-label`) of résumé roles and the project index. It is not a second spacing scale.

## Primitive API

At most about 25 classes. A new class needs a manifest entry first; `check:visual` fails on any class selector or static `class=` that is neither listed here nor a decided exception below, and on any listed class the CSS does not define.

`layout-page`, `layout-rail` (content column plus a sticky side rail from 1024px; inline above the content below it), `site-header`, `site-nav`, `site-footer`, `page-head` (DOM: `header.page-head > h1`, `p` for the lead line, `small` for the Mono meta line, in that order; About puts the `small` caption directly under the h1), `hero` (home only, with the cursor; the same `h1`, `p`, actions order), `label`, `btn`, `btn--primary`, `list-rows`, `row` (DOM: `ul.list-rows > li.row`, whose children are `a` for the title, `small` for the Mono date and `p` for the description, in that order; styled by element, not by class), `facts` (`dl.facts > dt + dd` pairs; also the résumé skills lines, the About interests and the movie detail), `role`, `role-when`, `hero-actions`, `toc` (post contents: dashed left rule, one heading per row, 24px targets; with JS the heading in view gets `aria-current="true"` in the accent, via `tocSpy.ts`), `filter-bar` (the dashed-bordered, wrapping row of chips and one input or label: the movie filters and the mixes genre chips), `poster-grid`, `poster`, `input`, `prose` (long-form reading: 68ch measure, 1.65 leading, 1px `--line` bordered images and videos, Mono 13 muted captions). The ProseImages component rewrites markdown images to declare the column width and loads the first one eagerly with high fetch priority; the first poster on /movies does the same.

Elements carry the rest of the grammar, so it needs no class:

- `h2` starts with the accent `##` marker everywhere; `label` takes `#` instead.
- `small` is the Mono 13 muted meta recipe (dates, counts, notes, status), shared with `facts dt`, `role-when` and `figcaption`.
- A pressed toggle is `[aria-pressed="true"]`; chips are plain buttons. Single-select chips sit in a `role="group"` with a visible `small` label; pressing the active chip resets.
- Footer links are muted by `site-footer a`.

## Decided exceptions

These are the only classes outside the API. Each has a reason a primitive cannot cover.

- `movie-*` and `modal-*`: the movie surface, in `07-movies.css`. The detail body reuses `facts`; recommendations reuse `list-rows` and `row` (no poster thumbnails).
- `site-nav-brand`, `site-nav-toggle`, `site-nav-list`: parts of `site-nav`, in `Navigation.astro`.
- `sr-only` and `skip-link`: accessibility utilities in `02-base.css`.
- `human-only`: the imprint's rot18 text, in `imprint.astro`.
- The moodbar SVG on `/mixes`: a data image loaded from the file host, so its gradients and colours come from the asset and are exempt from "no gradients" and "colour in tokens". The asset is generated with the ember palette (dark ember, `--accent`, `--text` as the three band colours) to keep the one-accent palette. The strips and the seek bar stretch the SVG with `object-fit: fill`, so the asset must carry `preserveAspectRatio="none"` on its root `svg`; an older SVG without it letterboxes (a small centred bar) but stays usable. A missing SVG leaves a plain `--surface` bar that still seeks.
- `astro-code`: emitted by Shiki; `pre.astro-code` is the code block.

Component-private parts use element selectors, ids or data attributes (`#pronunciation`, `[data-visible]`, `[data-show]`), never a new class. The JS-ready flag is `html[data-js]`.

## Variant discipline

- Classes used by one surface carry its prefix and live in that surface's partial: `movie-*` and `modal-*` in `07-movies.css`.
- One modifier per axis, written `block--modifier`. A variant that only one page uses stays in that page's component.
- `[hidden]` always wins: `02-base.css` resets it with `display: none !important`, so no component re-declares it and `check-layout` asserts no `[hidden]` element renders.
- State uses ARIA first: `aria-current`, `aria-pressed`, `aria-expanded`. A class state (`.active`) is allowed only where no ARIA attribute fits.
- Do not add dual-name shims, aliases or husk classes after a cutover. Delete the old name in the same change.

## Syntax colours

Code blocks keep the Shiki theme `github-dark-high-contrast` as the one syntax exception to the palette: its token colours are not manifest tokens, but they clear 4.5:1 on `--surface`. Shiki runs with `defaultColor: false` and one dark theme, so every token carries `--shiki-dark` and `05-content.css` applies it; the block fill is `--surface` and there are no inline-style overrides. Token weight and italic are flattened because Mono has one face.

## Do not introduce

- ad hoc colours, or values off the scales
- shadows, text-shadow, glows, blur, filters, blend modes, gradients, grain, vignette, shimmer
- tracked caps, uppercase labels
- a second type family or extra font weights
- fixed chrome other than the progress bar and back-to-top, or sticky elements other than the post TOC rail and the résumé section h2s

## Print and utility surfaces

- **Print** is black ink on white: `01-tokens.css` remaps the tokens under `@media print` (`color-scheme: light`, accent to black), and `06-print.css` hides the skip link, header, footer, progress bar, back-to-top and TOC, and appends `(url)` in Mono after external and `mailto:` links.
- **Imprint** is the page head plus prose. `.human-only` holds the rot18 text; the mechanism is the data attribute and the inline script. The class is `user-select: none` and no ligatures, with no texture: the protection is the encoded DOM, so the text stays legible.
- **404** is the page head plus a list of paths: `/contact` first, then `/blog` and `/`.
- **RSS feed** (`public/feed.css`) is raw RSS XML styled by CSS, with XHTML-namespaced links (`xmlns:h` on `<rss>`) for the "Read the post" and blog anchors, because browsers are removing XSLT (Chrome 158) and a CSS-only feed needs no transform. The feed route serves `application/xml`, since Chromium renders `application/rss+xml` as plain text. The stylesheet repeats the ember palette as literal values, because it is a standalone document, with radius 0, dark only, the 2px accent focus ring on `h|a`, and Plex (400, 700, Mono 400) from `public/fonts/` (same origin, which the CSP `font-src 'self'` allows). It hides the machine fields (link, guid, copyright, lastBuildDate) and orders the page explainer, title, description, then items (title, date, description, link). `check:visual` holds it to the palette, radius, ring and effect bans.
- **OG cards** (`scripts/gen-og-image.mjs`, specs in `src/data/ogCards.ts`) draw the site frame in Plex Sans 400 and 700 and Plex Mono 400 on the ember palette: the `[G` mark and wordmark, a Mono `#` label, Sans 700 headline, and one call to action in accent Mono that reads as an action, never as a clickable element. 1200x630 with everything 80px inside the edges. `public/og-default.png` is the committed home card (`node scripts/gen-og-image.mjs`). Posts, `/resume` and `/projects` get `/og/<name>.png` from `src/pages/og/[name].png.ts` at build time; `check:dist` asserts each page points at its own 1200x630 PNG. Theme colour and manifest background are `#0e0c0a`. Favicons and the touch icon keep the mark on near-black. The mark is the orange bracket and a G; the header shows the wordmark `[Gil Desmarais` at every width (the mark's bracket inline plus the name as Plex Sans 700 text; the [G lockup is for icons, avatars and OG only; `.agents/brand.md` in the me workspace).
