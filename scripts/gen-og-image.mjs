// One-off generator for public/og-default.png. Run by hand: node scripts/gen-og-image.mjs
import sharp from "sharp"
import fs from "node:fs"

const font = fs
  .readFileSync("node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-700-normal.woff2")
  .toString("base64")

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <style>
    @font-face { font-family: "Plex"; font-weight: 700; src: url(data:font/woff2;base64,${font}) format("woff2"); }
    text { font-family: "Plex", "Helvetica Neue", "DejaVu Sans", sans-serif; font-weight: 700; }
  </style>
  <rect width="1200" height="630" fill="#1d1f21"/>
  <rect x="80" y="200" width="12" height="230" fill="#ff8800"/>
  <text x="130" y="305" font-size="96" fill="#ffffff">Gil Desmarais</text>
  <text x="130" y="395" font-size="40" fill="#ff8800">Builder and software engineer in Berlin</text>
</svg>`

await sharp(Buffer.from(svg)).png().toFile("public/og-default.png")
