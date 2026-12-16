// Open Graph card renderer. Two modes, both run as their own Node process:
//   node scripts/gen-og-image.mjs           writes the committed default card, public/og-default.png
//   node scripts/gen-og-image.mjs --stdin   reads {name: spec} JSON, prints {name: base64 PNG} JSON
// The Astro endpoint src/pages/og/[name].png.ts uses --stdin so the cards are built with the site and never
// committed. Specs come from src/data/ogCards.ts; this file owns only layout.
// Text renders in IBM Plex Sans 400/700 and Mono 400 from @fontsource on any host: librsvg finds fonts via
// fontconfig, so the script points fontconfig at a private directory holding only the
// fontsource WOFFs (FreeType reads WOFF natively), never at the host's system fonts. A fresh process matters:
// fontconfig reads that setting once, when libvips loads.
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const fontDir = mkdtempSync(join(tmpdir(), "og-fonts-"))
for (const [family, file] of [
  ["ibm-plex-sans", "ibm-plex-sans-latin-400-normal.woff"],
  ["ibm-plex-sans", "ibm-plex-sans-latin-700-normal.woff"],
  ["ibm-plex-mono", "ibm-plex-mono-latin-400-normal.woff"],
]) {
  copyFileSync(join(root, "node_modules/@fontsource", family, "files", file), join(fontDir, file))
}
writeFileSync(
  join(fontDir, "fonts.conf"),
  `<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "fonts.dtd">
<fontconfig><dir>${fontDir}</dir><cachedir>${join(fontDir, "cache")}</cachedir></fontconfig>`,
)
process.env.FONTCONFIG_FILE = join(fontDir, "fonts.conf")
const { default: sharp } = await import("sharp")

// Ember palette from src/styles/partials/01-tokens.css.
const c = { bg: "#0e0c0a", text: "#f7f0eb", muted: "#b3a69c", accent: "#ff8800", line: "#2e2621" }
// LinkedIn crops the edges and shows the card small: keep everything 80px inside.
const X = 80
const R = 1120
const BOTTOM = 566 // last text baseline

const logo = readFileSync(join(root, "src/assets/images/logo-borderless.svg"), "utf8").match(
  /<svg[^>]*>([\s\S]*)<\/svg>/,
)[1]

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;")
const NBSP = " " // plain text runs keep it
// Accent "#" marker plus label; one Mono advance is 0.6em, so dx supplies the space (a trailing space in a
// tspan has no advance in librsvg).
const marker = (size, label) =>
  `<tspan fill="${c.accent}">#</tspan><tspan dx="${size * 0.6}">${esc(label)}</tspan>`
const style = `.sans{font-family:"IBM Plex Sans"}.mono{font-family:"IBM Plex Mono";font-weight:400}.b{font-weight:700}.r{font-weight:400}text,tspan{white-space:pre}`
const frame = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><style>${style}</style><rect width="1200" height="630" fill="${c.bg}"/>${body}</svg>`

// Width of a text run, measured by rendering it and trimming (librsvg has no text-metrics API).
async function width(text, family, weight, size) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="${size * 2}"><text x="10" y="${size * 1.4}" font-family="IBM Plex ${family}" font-weight="${weight}" font-size="${size}" fill="#fff">${esc(text)}</text></svg>`
  const { info } = await sharp(Buffer.from(svg)).trim({ threshold: 5 }).toBuffer({ resolveWithObject: true })
  return info.width
}
async function wrap(text, family, weight, size, max) {
  const out = []
  let line = ""
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word
    if (line && (await width(next, family, weight, size)) > max) {
      out.push(line)
      line = word
    } else line = next
  }
  return [...out, line]
}
const lines = (arr, x, y, lh, attrs) =>
  arr.map((t, i) => `<text x="${x}" y="${y + i * lh}" ${attrs}>${esc(t)}</text>`).join("")
const rule = (y) =>
  `<line x1="${X}" y1="${y}" x2="${R}" y2="${y}" stroke="${c.line}" stroke-width="2" stroke-dasharray="8 8"/>`

// Site wordmark: the [G] mark plus the name in Mono, as in the nav; optional "# Label" on the right.
const wordmark = (label) =>
  `<g transform="translate(${X} 56) scale(0.25)">${logo}</g>` +
  `<text class="mono" x="${X + 84}" y="${56 + 43}" font-size="32" fill="${c.text}">Gil Desmarais</text>` +
  (label
    ? `<text class="mono" x="${R}" y="${56 + 43}" font-size="32" fill="${c.muted}" text-anchor="end">${marker(32, label)}</text>`
    : "")

// The site's primary button: outlined accent with a "$ " prefix. A picture of the button, not a link.
const button = (x, y, label) => {
  const w = 48 + 24 * (label.length + 2)
  return {
    w,
    svg: `<rect x="${x + 1}" y="${y + 1}" width="${w}" height="72" fill="none" stroke="${c.accent}" stroke-width="2"/><text class="mono" x="${x + 24}" y="${y + 50}" font-size="40" fill="${c.accent}">$${NBSP}${esc(label)}</text>`,
  }
}

const cards = {
  async home() {
    const h1 = ["I build and run systems that", "move business numbers."]
    const size = 76
    const last = await width(h1[1], "Sans", 700, size)
    const btn = button(X, 470, "Résumé")
    return (
      wordmark() +
      lines(h1, X, 236, 88, `class="sans b" font-size="${size}" fill="${c.text}"`) +
      `<rect x="${X + last + 12}" y="${236 + 88 - 66}" width="36" height="70" fill="${c.accent}"/>` +
      lines(
        ["html2rss MCP, dotfiles agent skills, and", "published Rust, Swift, and WASM."],
        X,
        388,
        42,
        `class="sans r" font-size="34" fill="${c.muted}"`,
      ) +
      btn.svg +
      `<text class="mono" x="${X + btn.w + 36}" y="${470 + 49}" font-size="34" fill="${c.muted}">gil.desmarais.de/resume</text>`
    )
  },

  async post({ title, date }) {
    let size = 80
    let t = await wrap(title, "Sans", 700, size, R - X)
    while (t.length > 3 && size > 52) {
      size -= 4
      t = await wrap(title, "Sans", 700, size, R - X)
    }
    return (
      wordmark("Blog") +
      lines(
        t,
        X,
        200 + size,
        Math.round(size * 1.15),
        `class="sans b" font-size="${size}" fill="${c.text}"`,
      ) +
      rule(500) +
      `<text class="mono" x="${X}" y="${BOTTOM}" font-size="38" fill="${c.accent}">Read on gil.desmarais.de →</text>` +
      `<text class="mono" x="${R}" y="${BOTTOM}" font-size="32" fill="${c.muted}" text-anchor="end">${esc(date)}</text>`
    )
  },

  // headline, facts: [[label, detail]] (3), availability
  async resume({ headline, facts, availability }) {
    const role = await wrap(headline, "Sans", 400, 34, R - X)
    const colW = (R - X) / 3
    const row = facts
      .map(([n, d], i) => {
        const x = X + i * colW
        return `<text class="mono" x="${x}" y="396" font-size="32" fill="${c.text}">${marker(32, n)}</text><text class="sans r" x="${x}" y="436" font-size="30" fill="${c.muted}">${esc(d)}</text>`
      })
      .join("")
    return (
      wordmark("Résumé") +
      `<text class="sans b" x="${X}" y="244" font-size="112" fill="${c.text}">Gil Desmarais</text>` +
      lines(role, X, 304, 42, `class="sans r" font-size="34" fill="${c.muted}"`) +
      row +
      `<text class="sans r" x="${X}" y="492" font-size="30" fill="${c.text}">${esc(availability)}</text>` +
      rule(524) +
      `<text class="mono" x="${X}" y="${BOTTOM + 14}" font-size="40" fill="${c.accent}">Read the résumé →</text>`
    )
  },

  // title, items: [[name, proof]] (3)
  async projects({ title, items }) {
    const rows = items
      .map(([n, p], i) => {
        const y = 330 + i * 70
        return (
          (i ? rule(y - 46) : "") +
          `<text class="mono" x="${X}" y="${y}" font-size="36" fill="${c.text}">${marker(36, n)}</text>` +
          `<text class="sans r" x="${R}" y="${y}" font-size="32" fill="${c.muted}" text-anchor="end">${esc(p)}</text>`
        )
      })
      .join("")
    return (
      wordmark("Projects") +
      `<text class="sans b" x="${X}" y="244" font-size="112" fill="${c.text}">${esc(title)}</text>` +
      rows +
      rule(524) +
      `<text class="mono" x="${X}" y="${BOTTOM + 14}" font-size="38" fill="${c.accent}">$${NBSP}</text><text class="mono" x="${X + 46}" y="${BOTTOM + 14}" font-size="38" fill="${c.text}">open gil.desmarais.de/projects</text>`
    )
  },
}

const render = async (spec) =>
  sharp(Buffer.from(frame(await cards[spec.kind](spec))))
    .png({ palette: true, colors: 16, compressionLevel: 9 })
    .toBuffer()

try {
  if (process.argv[2] === "--stdin") {
    const specs = JSON.parse(readFileSync(0, "utf8"))
    const out = {}
    for (const [name, spec] of Object.entries(specs)) out[name] = (await render(spec)).toString("base64")
    process.stdout.write(JSON.stringify(out))
  } else {
    writeFileSync(join(root, "public/og-default.png"), await render({ kind: "home" }))
  }
} finally {
  rmSync(fontDir, { recursive: true, force: true })
}
