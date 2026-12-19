default: check

lint: lint-prettier lint-css

lint-prettier:
	npm exec prettier -- . --check

lint-css:
	npm exec stylelint -- "src/**/*.{css,astro}" --allow-empty-input

lintfix: lintfix-prettier lintfix-css

lintfix-prettier:
	npm exec prettier -- . --write

lintfix-css:
	npm exec stylelint -- "src/**/*.{css,astro}" --fix --allow-empty-input

fix: lintfix

test:
	npm test

clean:
	find . -type d -empty -delete
	find . -type f -empty -delete

ci-install:
	npm ci

dev:
	make serve

serve:
	npm run dev

build:
	npm run build

lint-xml:
	xmllint --noout dist/client/feed.xml
	xmllint --noout dist/client/sitemap-index.xml
	xmllint --noout dist/client/sitemap-0.xml

# Quick local gate: build + visual/dist guardrails + XML well-formedness + astro check.
check: build
	npm run check:visual
	npm run check:dist
	$(MAKE) lint-xml
	npm run check

# Browser gate against the built site (needs `npx playwright install chromium` once).
check-layout:
	npm run check:layout
	npm run check:mixes

# Pre-PR gate: matches CI lint/test/build/check surfaces, plus the browser layout gate.
ready: lint test check check-layout
