# Repository guidelines

Only what the tree and tooling cannot tell you.

## Sources of truth

- `src/data/movies.json` is the runtime movie catalog. `ratings.csv` (repo root, untracked) is operator input: run `bin/migrate-ratings`, review `src/data/recommendations.json`, then restart `npm run dev` so the server cache reloads.
- Meta descriptions and llms excerpts for `/`, `/about`, `/resume`, `/contact`, `/projects` come from `corePage(path)` in `src/data/site.ts`. `/blog`, `/movies`, `/imprint` own theirs.
- `src/seo.ts` is the single noindex list; sitemap filtering and the BaseLayout robots default both call it. Résumé keeps an explicit robots prop.
- Pages import the movie catalog from `src/movies`, not deep utils paths.
- When the parent workspace has `../.agents/plan/product.md` (the hiring doctrine), copy on the hiring pages must satisfy it. Otherwise follow the checks.

## Gates

- Before committing: `make check` (build, `check:visual`, `check:dist`, `lint-xml`, `astro check`). `check:dist` and `check:visual` encode the content and layout rules; fix the page, not the script.
- Before a PR: `make lintfix && make ready` (lint, Vitest, `make check`). CI runs the same surfaces; `lint-xml` needs `xmllint`.

## Traps

- Astro `compressHTML` drops whitespace between text and `<a>` across a line break. Keep the space on the tag's line or use `{" "}`.
- Component and page CSS take values from `src/styles/partials/01-tokens.css` (Stylelint enforces colors and tracking). Breakpoints are the scale documented there, which Stylelint does not check; max-width queries use `<`. Movie-grid exceptions: 1200 and 380.
- Poster placeholders (`public/poster-*.svg`) are `<img>`-loaded, so fonts and `<text>` are unreliable: draw geometry on the existing palette.
- `bin/` is operator CLIs; `scripts/` is build and CI helpers.
