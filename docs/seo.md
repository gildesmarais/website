# SEO and sharing

Source of truth for how pages present themselves to search engines, link previews and agents. `scripts/check-dist.mjs` enforces every rule marked **gate**; when a gate fails, fix the page, not the script. The inbound doctrine (which source lands on which page) lives in the parent workspace, `../.agents/product.md`, section "Inbound".

Targets: Lighthouse SEO 100 on every indexable page; a share preview on LinkedIn, Slack and chat apps that shows the page's own card, title and description.

## Rules

**Indexing**

- `src/seo.ts` is the only noindex list. Noindex pages (404, `/contact`, `/imprint`, `/mixes`, movie detail pages) are out of the sitemap and exempt from the description and title rules below. **gate**: no sitemap URL carries noindex; 404 is noindex.
- `/mixes` is unlisted: noindex, no link from any page, nav, sitemap, feed or llms. Its `vercel.json` CSP source is the only one that allows the file host (`connect-src`, `img-src`, `media-src`); the site-wide CSP excludes `/mixes`, and `src/vercelHeaders.test.ts` asserts one CSP per path. The `index.json` contract is documented in `src/mixes/catalog.ts`.
- Every indexable page has an absolute https canonical in the sitemap's trailing-slash form, and `og:url` equals it. **gate**
- `robots.txt` references the sitemap; `/llms.txt` links resolve; `/.well-known/llms.txt` 301s to `/llms.txt`. **gate**

**Titles and descriptions**

- Meta description: 120–160 characters (code points), on every indexable page. `og:description` and `twitter:description` are the same string; BaseLayout derives both from the one `description` prop. **gate**
- `<title>`: at most 60 characters. BaseLayout drops the site-name suffix when it would pass 60; a post whose own title still passes 60 sets `metaTitle` in its frontmatter (used for `<title>` and `og:title` only; the h1 and the card keep the real title). **gate**
- Where descriptions live: `corePage(path)` in `src/data/site.ts` for `/`, `/about`, `/resume`, `/contact`, `/projects`; the page file for `/blog`, `/blog/archive`, `/movies`, `/movies/recommendations`; frontmatter `description` for posts. Post descriptions also render under the post h1, so they are page copy.
- Write them with the voice guide (`../.agents/voice.md`): name what the reader gets, from the page's own content; no "This post…" openers, no em-dashes, no claims the page does not back. German posts get German descriptions. The home hero subtitle stays free of first person (**gate**); the meta description may carry the thesis.

**Links**

- Link text names its destination. Generic text ("here", "click here", "read more", "more", "link", "this", "hier", "mehr", "weiter", …) fails the build on every page, post bodies included. **gate**

**Structured data**

- Exactly one Person node (with `jobTitle`, `homeLocation`, `knowsAbout`, an absolute `image` that exists) on `/`, `/resume`, `/projects` and every post, plus `BlogPosting` with `datePublished` on every post. **gate**

**Share cards (Open Graph)**

- 1200×630 PNG, absolute https `og:image` with width, height and alt; `twitter:card` is `summary_large_image` and `twitter:image` equals `og:image`. **gate**
- Landing pages get their own card, generated at build by `src/pages/og/[name].png.ts` from `src/data/ogCards.ts`: every post, `/resume`, `/projects`. Every other page uses the committed `public/og-default.png` (regenerate with `node scripts/gen-og-image.mjs`). **gate**: each landing page points at its own existing 1200×630 card.
- Feed items carry the post card as `media:content` (reader thumbnail) and the channel has a logo `<image>`. **gate**
- Card copy comes from site data, never hand-typed numbers: résumé proofs must appear in `src/content/resume.yaml` (Vitest), project proofs come from `src/data/projects.ts`.
- Post frontmatter `ogTitle` sets a card-only title. A title that cannot fit 3 lines, or has an unbreakable over-wide word, fails the build and names the post.
- Cards render only with the private IBM Plex TTFs from `@expo-google-fonts/ibm-plex-sans` and `@expo-google-fonts/ibm-plex-mono`, never host fonts. A startup width check in `scripts/gen-og-image.mjs` fails the build with "OG fonts not loaded" if they do not load, and `check-dist` enforces a minimum card size. **gate**
- Cards carry a call to action (`Read on gil.desmarais.de →`, `Read the résumé →`, a `$ open …` path) and keep all text 80px inside the edges, since LinkedIn crops; the bottom wave strip may be cropped. Design rules: `docs/design-system.md`, "OG cards".

**Agents**

- `src/content/llms.ts` owns every agent-facing text: `/llms.txt`, `/llms-full.txt`, and the markdown twins. Hiring-narrative bans apply to all of them. **gate**
- Markdown twins: the core pages except `/movies`, plus every visible post, answer `Accept: text/markdown` with markdown at the same URL; everyone else gets HTML. `generatePageMarkdowns` is the one list; `src/pages/[...page].md.ts` emits `/index.md`, `/about.md`, `/blog/<id>.md` (`markdownPathFor` in `src/seo.ts` owns the URL shape), and the twins stay out of the sitemap.
- Routing stays static (no function per request): `scripts/markdown-negotiation.mjs` patches `.vercel/output/config.json` after the adapter writes it. It adds a `has: accept` route per twin before the first handle, `Vary: Accept` on every negotiated page, and after the filesystem handle `/404.md` with status 404 for unknown paths that ask for markdown. Overrides serve `.md`, `llms.txt` and `llms-full.txt` as `text/markdown; charset=utf-8`. `vercel.json` rewrites cannot do this, because a static file wins over them. **gate**: the `/` and 404 routes and the override exist.
- A `.md` file in the build output that neither `src/pages/[...page].md.ts` nor `src/pages/404.md.ts` emitted fails the build (`assertOwnedMarkdown`).
- The `has: accept` match skips a `text/markdown` range with `q=0`; any other listed `text/markdown` wins, since static routing ranks no q-values.
- A directly requested `.md` URL carries `X-Robots-Tag: noindex`; the negotiated page URL does not. **gate**
- `/404.md` links `/llms.txt` and `/sitemap-index.xml` as absolute URLs. **gate**
- Check after deploy: `curl -sI -H 'Accept: text/markdown' https://gil.desmarais.de/` shows `content-type: text/markdown` and `vary: Accept`; the same on `/no-such-page` shows status 404.

## Workflows

**New post**

1. Frontmatter `description` 120–160 characters, written as share text.
2. `npm run build`: the card generates; a title that cannot fit 3 lines fails the build and names the post.
3. Link onward to another post or `/resume`; no generic link text.
4. `make ready`.

**New or changed landing page** (anything the CV, LinkedIn or GitHub links to)

1. Its own card spec in `src/data/ogCards.ts` and route in `src/pages/og/[name].png.ts`; extend the check-dist card list.
2. Title and description written for that source's reader (hiring for `/resume` and `/projects`).

**After a release** that changes `/`, `/resume`, `/projects` or a shared post: re-scrape each URL in LinkedIn's Post Inspector; LinkedIn caches previews for days.

## Verifying beyond the gates

- Lighthouse SEO against a static serve of `dist/client`: `npx lighthouse <url> --only-categories=seo` should report 100. Run it on `/`, `/resume`, one English and one German post when a change touches `BaseLayout`, `PostLayout`, `site.ts` or the content schema.
- Inspect a generated card by opening `dist/client/og/<name>.png` after a build; check text renders in Plex, not boxes.
