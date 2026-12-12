// One-off generator for public/og-default.png. Run by hand: node scripts/gen-og-image.mjs
// Text renders in IBM Plex Sans Bold from @fontsource on any host: librsvg finds fonts via
// fontconfig, so the script points fontconfig at a private directory holding only the
// fontsource WOFF (FreeType reads WOFF natively), never at the host's system fonts.
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

const fontDir = mkdtempSync(join(tmpdir(), "og-fonts-"))
copyFileSync(
  "node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-700-normal.woff",
  join(fontDir, "ibm-plex-sans-700.woff"),
)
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

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <style>text { font-family: "IBM Plex Sans"; font-weight: 700; }</style>
  <rect width="1200" height="630" fill="#1d1f21"/>
  <rect x="80" y="200" width="12" height="230" fill="#ff8800"/>
  <text x="130" y="305" font-size="96" fill="#ffffff">Gil Desmarais</text>
  <text x="130" y="395" font-size="40" fill="#ff8800">Builder and software engineer in Berlin</text>
  <g transform="translate(890 155) scale(0.9375)">${logo}</g>
</svg>`

try {
  await sharp(Buffer.from(svg)).png().toFile("public/og-default.png")
} finally {
  rmSync(fontDir, { recursive: true, force: true })
}
