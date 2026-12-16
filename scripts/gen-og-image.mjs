// One-off generator for public/og-default.png. Run by hand: node scripts/gen-og-image.mjs
// Text renders in IBM Plex Sans Bold and Mono Regular from @fontsource on any host: librsvg finds fonts via
// fontconfig, so the script points fontconfig at a private directory holding only the
// fontsource WOFFs (FreeType reads WOFF natively), never at the host's system fonts.
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

const fontDir = mkdtempSync(join(tmpdir(), "og-fonts-"))
for (const [family, file] of [
  ["ibm-plex-sans", "ibm-plex-sans-latin-700-normal.woff"],
  ["ibm-plex-mono", "ibm-plex-mono-latin-400-normal.woff"],
]) {
  copyFileSync(`node_modules/@fontsource/${family}/files/${file}`, join(fontDir, file))
}
writeFileSync(
  join(fontDir, "fonts.conf"),
  `<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "fonts.dtd">
<fontconfig><dir>${fontDir}</dir><cachedir>${join(fontDir, "cache")}</cachedir></fontconfig>`,
)
// fontconfig reads this when libvips loads, so set it before importing sharp.
process.env.FONTCONFIG_FILE = join(fontDir, "fonts.conf")
const { default: sharp } = await import("sharp")

// Logo marks from the nav's vector source, rendered at 256 units and scaled into the card.
const logo = readFileSync("src/assets/images/logo-borderless.svg", "utf8").match(
  /<svg[^>]*>([\s\S]*)<\/svg>/,
)[1]

// Ember palette from src/styles/partials/01-tokens.css, drawn as the site frame: Mono path, Sans name.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <style>
    .sans { font-family: "IBM Plex Sans"; font-weight: 700; }
    .mono { font-family: "IBM Plex Mono"; font-weight: 400; }
  </style>
  <rect width="1200" height="630" fill="#0e0c0a"/>
  <text class="mono" x="80" y="120" font-size="28" fill="#ff8800">#</text>
  <text class="mono" x="112" y="120" font-size="28" fill="#b3a69c">gil.desmarais.de</text>
  <text class="sans" x="80" y="320" font-size="104" fill="#f7f0eb">Gil Desmarais</text>
  <text class="mono" x="80" y="405" font-size="36" fill="#ff8800">$</text>
  <text class="mono" x="120" y="405" font-size="36" fill="#f7f0eb">Builder and software engineer in Berlin</text>
  <line x1="80" y1="520" x2="1120" y2="520" stroke="#2e2621" stroke-width="2" stroke-dasharray="8 8"/>
  <text class="mono" x="80" y="570" font-size="26" fill="#b3a69c">/about  /resume  /blog  /projects  /contact</text>
  <g transform="translate(890 70) scale(0.9375)">${logo}</g>
</svg>`

try {
  await sharp(Buffer.from(svg)).png().toFile("public/og-default.png")
} finally {
  rmSync(fontDir, { recursive: true, force: true })
}
