// Asserts the design manifest (docs/design-system.md) against the source tree.
// Fix the page or the manifest, never the check: a loosened rule is a design change.
import fs from "node:fs"
import path from "node:path"

const root = new URL("..", import.meta.url).pathname
const errors = []
const fail = (message) => errors.push(message)
const read = (file) => fs.readFileSync(path.join(root, file), "utf8")

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(rel, out)
    else out.push(rel)
  }
  return out
}

// CSS surfaces: partials plus the <style> blocks and style="" attributes of Astro files.
const TOKENS = "src/styles/partials/01-tokens.css"
const globalCss = read("src/styles/global.css")
const imports = [...globalCss.matchAll(/@import\s+(?:url\()?["']([^"']+)["']\)?;/g)].map((m) => m[1])
if (imports.length !== 7) fail(`Expected 7 global CSS imports, found ${imports.length}`)
for (const rel of imports) {
  if (!fs.existsSync(path.join(root, "src/styles", rel))) fail(`Missing imported stylesheet: ${rel}`)
}

const cssSources = []
for (const file of walk("src")) {
  if (file.endsWith(".css")) {
    cssSources.push({ file, css: read(file) })
  } else if (file.endsWith(".astro")) {
    const src = read(file)
    const blocks = [...src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1])
    const attrs = [...src.matchAll(/\sstyle="([^"]*)"/g)].map((m) => m[1])
    const css = [...blocks, ...attrs].join("\n")
    if (css) cssSources.push({ file, css })
  }
}
// The RSS feed is a standalone XML document styled by public/feed.css, which cannot import tokens.
// It repeats the palette as literals; every bank below still applies to it, with the exemptions named here.
const FEED = "public/feed.css"
cssSources.push({ file: FEED, css: read(FEED) })
const feedClasses = ["about"]
const feedFaces = [
  ["IBM Plex Sans", "400", "/fonts/ibm-plex-sans-400.woff2"],
  ["IBM Plex Sans", "700", "/fonts/ibm-plex-sans-700.woff2"],
  ["IBM Plex Mono", "400", "/fonts/ibm-plex-mono-400.woff2"],
]
const withoutTokens = cssSources.filter(({ file }) => file !== TOKENS && file !== FEED)

// 1. Tokens: the palette, the ring and the root scale are fixed values.
// Stylelint may shorten #ff8800 to #f80; compare long forms.
const tokens = read(TOKENS).replace(/#([0-9a-f])([0-9a-f])([0-9a-f])\b/gi, "#$1$1$2$2$3$3")
const required = [
  "--bg: #0e0c0a",
  "--surface: #171310",
  "--surface-2: #241e1a",
  "--text: #f7f0eb",
  "--muted: #b3a69c",
  "--ctl: #72665e",
  "--line: #2e2621",
  "--accent: #ff8800",
  "--accent-hover: #ffa640",
  "--on-accent: #0e0c0a",
  "--ring-width: 2px",
  "--ring-offset: 2px",
  "--motion: 150ms",
]
for (const snippet of required) if (!tokens.includes(snippet)) fail(`${TOKENS}: missing "${snippet}"`)
for (const px of [4, 8, 12, 16, 24, 32, 48, 64, 96]) {
  if (!new RegExp(`--space-${px}:`).test(tokens)) fail(`${TOKENS}: missing --space-${px}`)
}
if (
  !/@media \(width >= 1536px\)\s*{\s*html\s*{\s*font-size: 112\.5%/.test(
    read("src/styles/partials/02-base.css"),
  )
) {
  fail("02-base.css: root must scale to 112.5% at 1536")
}
if (!/prefers-reduced-motion: reduce\)\s*{\s*:root\s*{\s*--motion: 0s/.test(tokens)) {
  fail(`${TOKENS}: --motion must be 0s under reduced motion`)
}

// 2. Removed tokens, effects and names must not return.
const removed = [
  [/--brand-/, "--brand-* tokens"],
  [/--ui-/, "--ui-* tokens"],
  [/--accent-a\d|--accent-shimmer|--accent-rail|--accent-size/, "accent alpha ladder / shimmer / rail"],
  [/shimmer|grain|vignette|noise|glow/i, "grain / vignette / shimmer / noise / glow"],
  [
    /--blur-|backdrop-filter|--lift-|--shadow-|--press-shift|--stagger/,
    "blur / lift / shadow / stagger effects",
  ],
  [/box-shadow|(?<![-\w])text-shadow/, "box-shadow / text-shadow"],
  [/(?<![\w])(-webkit-)?filter\s*:|mix-blend-mode/, "filter / blend mode"],
  // A mask-image edge fade on a scrolling row is not a painted gradient; any other gradient is.
  [/gradient\(/, "gradients", (css) => css.replace(/mask-image:[^;}]*/g, "")],
  [/font-size-root|131\.25%/, "the five-step root ladder"],
  [/data-theme|\[data-corners\]|data-corners/, "theme switch / corner bracket"],
]
for (const { file, css } of cssSources) {
  for (const [pattern, label, prepare = (text) => text] of removed) {
    if (pattern.test(prepare(css))) fail(`${file}: ${label} must not return`)
  }
}

// Transforms: the flat progress bar scales on X and nothing else. The allowance covers only the
// `#scroll-progress` rule and its `grow-progress` keyframes in 04-layout.css.
const TRANSFORM_PROP = /(?<![-\w])(transform|rotate|translate|scale)\s*:\s*([^;}]+)/g
const progressRules = [/#scroll-progress\s*{[^}]*}/g, /@keyframes grow-progress\s*{(?:[^{}]*{[^}]*})*[^}]*}/g]
const progressOnly = /^(transform):\s*(scaleX\((0|1)\)|none)$/
for (const { file, css: raw } of cssSources) {
  const css = raw.replace(/\/\*[\s\S]*?\*\//g, "")
  let rest = css
  if (file === "src/styles/partials/04-layout.css") {
    for (const rule of progressRules) {
      for (const hit of css.matchAll(rule)) {
        for (const m of hit[0].matchAll(TRANSFORM_PROP)) {
          if (!progressOnly.test(`${m[1]}: ${m[2].trim()}`))
            fail(`${file}: progress bar may only use transform: scaleX, found "${m[1]}: ${m[2].trim()}"`)
        }
        rest = rest.replace(hit[0], "")
      }
    }
  }
  for (const m of rest.matchAll(TRANSFORM_PROP)) {
    const decl = `${m[1]}: ${m[2].trim()}`
    fail(`${file}: "${decl}" is outside the allowed exceptions`)
  }
}

// 3. Colour lives in tokens only.
for (const { file, css } of withoutTokens) {
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, "")
  if (/#[0-9a-f]{3,8}\b/i.test(stripped.replace(/url\([^)]*\)/g, "")))
    fail(`${file}: hex colour outside ${TOKENS}`)
  if (/\b(rgb|rgba|hsl|hsla|oklch|oklab|lab|lch)\(/i.test(stripped))
    fail(`${file}: colour function outside ${TOKENS}`)
}

// The feed's literals must be palette values from the tokens.
const paletteHex = new Set(tokens.match(/#[0-9a-f]{6}\b/gi).map((h) => h.toLowerCase()))
const feedCss = read(FEED).replace(/\/\*[\s\S]*?\*\//g, "")
for (const hex of feedCss.match(/#[0-9a-f]{3,8}\b/gi) ?? []) {
  if (!paletteHex.has(hex.toLowerCase())) fail(`${FEED}: ${hex} is not a palette token value`)
}
if (/\b(rgb|rgba|hsl|hsla|oklch|oklab|lab|lch)\(/i.test(feedCss)) fail(`${FEED}: colour function`)

// 4. Radius 0, one focus ring, colour-and-opacity motion, no tracked caps.
for (const { file, css } of cssSources) {
  for (const m of css.matchAll(/border(?:-[a-z]+){0,2}-radius:\s*([^;}]+)/g)) {
    if (m[1].trim() !== "0") fail(`${file}: border-radius must be 0, found "${m[1].trim()}"`)
  }
  for (const m of css.matchAll(/(?<![-\w])outline:\s*([^;}]+)/g)) {
    if (m[1].trim() !== (file === FEED ? "2px solid #ff8800" : "var(--ring)"))
      fail(`${file}: outline must be var(--ring), found "${m[1].trim()}"`)
  }
  for (const m of css.matchAll(/outline-offset:\s*([^;}]+)/g)) {
    if (!(file === FEED ? /^(2px|0)$/ : /^(var\(--ring-offset\)|0)$/).test(m[1].trim()))
      fail(`${file}: outline-offset must be var(--ring-offset)`)
  }
  for (const m of css.matchAll(/transition(?:-property)?:\s*([^;}]+)/g)) {
    if (/transform|box-shadow|filter|width|height|margin|top|left|right|bottom|\ball\b/.test(m[1])) {
      fail(`${file}: transitions animate colour and opacity only, found "${m[1].trim().slice(0, 60)}"`)
    }
    if (/\d(ms|s)\b/.test(m[1]) && file !== TOKENS) fail(`${file}: transition durations come from --motion`)
  }
  if (/text-transform:\s*uppercase/.test(css)) fail(`${file}: labels are sentence case, no uppercase`)
}
if (!/outline:\s*var\(--ring\)/.test(read("src/styles/partials/03-typography.css"))) {
  fail("03-typography.css: focus-visible must use var(--ring)")
}

// 5. Fonts: Plex Sans 400, 400 italic, 700 and Plex Mono 400 only.
const allowedFonts = [
  "@fontsource/ibm-plex-sans/latin-400.css",
  "@fontsource/ibm-plex-sans/latin-400-italic.css",
  "@fontsource/ibm-plex-sans/latin-700.css",
  "@fontsource/ibm-plex-mono/latin-400.css",
]
const layout = read("src/layouts/BaseLayout.astro")
const fontCss = [...layout.matchAll(/import "(@fontsource\/[^"]+\.css)"/g)].map((m) => m[1])
if (fontCss.sort().join() !== [...allowedFonts].sort().join())
  fail(`BaseLayout font imports must be exactly ${allowedFonts.join(", ")}`)
for (const { file, css } of cssSources)
  if (file !== FEED && /@font-face/.test(css)) fail(`${file}: no extra @font-face`)
const declaredFaces = [...feedCss.matchAll(/@font-face\s*{([^}]*)}/g)].map(([, body]) => [
  body.match(/font-family:\s*"([^"]+)"/)?.[1],
  body.match(/font-weight:\s*(\d+)/)?.[1],
  body.match(/url\("([^"]+)"\)/)?.[1],
])
if (JSON.stringify(declaredFaces) !== JSON.stringify(feedFaces))
  fail(`${FEED}: @font-face must be exactly Plex Sans 400, Plex Sans 700 and Plex Mono 400 from /fonts`)
for (const file of walk("src")) {
  if (!/\.(astro|css|ts)$/.test(file)) continue
  const hit = read(file).match(
    /@fontsource\/[^"']*?(?:latin-(?:100|200|300|500|600|800|900)|latin-ext|mono\/[^"']*italic)[^"']*/,
  )
  if (hit) fail(`${file}: font file outside the allowed faces: ${hit[0]}`)
}

// 6. The class API: every class selector and static class="" is in the manifest's Primitive API or its
// Decided exceptions, and every listed API class is defined by the CSS. `x-*` in the manifest allows a prefix.
const manifest = read("docs/design-system.md")
const section = (heading) => {
  const start = manifest.indexOf(`## ${heading}`)
  const end = manifest.indexOf("\n## ", start + 1)
  return manifest.slice(start, end < 0 ? undefined : end)
}
const names = (text) => [...text.replace(/\([^)]*\)/g, "").matchAll(/`([a-z][\w-]*\*?)`/g)].map((m) => m[1])
const api = names(section("Primitive API").split("\nElements carry")[0])
const exceptions = names(section("Decided exceptions"))
const allowed = [...api, ...exceptions].filter((name) => !name.startsWith("pre."))
const isAllowed = (cls) => allowed.some((a) => (a.endsWith("*") ? cls.startsWith(a.slice(0, -1)) : cls === a))
const defined = new Set()
const used = new Map()
for (const { file, css } of cssSources) {
  for (const prelude of css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{};]+)\{/g)) {
    if (prelude[1].trim().startsWith("@")) continue
    const selector = prelude[1].replace(/\[[^\]]*\]/g, "").replace(/"[^"]*"|'[^']*'/g, "")
    for (const m of selector.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) {
      if (file === FEED && feedClasses.includes(m[1])) continue
      defined.add(m[1])
      used.set(m[1], file)
    }
  }
}
for (const file of walk("src").filter((f) => f.endsWith(".astro"))) {
  const markup = read(file).replace(/<style[^>]*>[\s\S]*?<\/style>/g, "")
  for (const m of markup.matchAll(/\sclass="([^"{}]*)"/g)) {
    for (const cls of m[1].split(/\s+/).filter(Boolean)) used.set(cls, file)
  }
  if (/\sclass=\{|class:list/.test(markup)) fail(`${file}: dynamic class names bypass the class API`)
}
for (const [cls, file] of used)
  if (!isAllowed(cls)) fail(`${file}: class "${cls}" is not in the manifest's class API`)
for (const cls of api)
  if (!cls.endsWith("*") && !defined.has(cls)) fail(`Manifest API lists "${cls}" but no CSS defines it`)

if (errors.length > 0) {
  console.error("Visual guardrail check failed:")
  for (const message of errors) console.error(`- ${message}`)
  process.exit(1)
}
console.log(
  "Visual guardrails passed: manifest tokens, removed effects, transforms, colour, radius, ring, motion, fonts and the class API hold.",
)
