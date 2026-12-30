import { readdir, readFile, writeFile } from "node:fs/promises"
import { relative, sep } from "node:path"
import { fileURLToPath } from "node:url"
import { negotiatedPathFor } from "../src/seo.ts"

const MARKDOWN_TYPE = "text/markdown; charset=utf-8"
const NOT_FOUND_FILE = "/404.md"
// Their endpoints declare text/markdown; static output would serve them as text/plain.
const MARKDOWN_TEXT_FILES = ["/llms.txt", "/llms-full.txt"]
// The endpoints that own every .md file in the build output, keyed as astro:build:done `assets` keys them.
const MARKDOWN_ROUTES = ["/[...page].md", "/404.md"]
// Media types are case-insensitive; spell it as classes so the pattern needs no regex flags.
const caseless = (text) => text.replace(/[a-z]/g, (c) => `[${c}${c.toUpperCase()}]`)
// Static routing has no q-value ranking: a listed text/markdown wins unless its range says q=0.
const refusesRange = "(?![^,]*;\\s*[qQ]\\s*=\\s*0(?:\\.0{0,3})?\\s*(?:[;,]|$))"
export const ACCEPT_MARKDOWN_RE = `(?:^|[\\s,])${caseless("text/markdown")}${refusesRange}(?:[\\s;,]|$)`
const acceptsMarkdown = [{ type: "header", key: "accept", value: { re: ACCEPT_MARKDOWN_RE } }]
const vary = { Vary: "Accept" }
// A directly requested twin is a duplicate of its page; negotiated responses keep the page's own robots.
const noindexTwins = { src: "^/.+\\.md$", headers: { "X-Robots-Tag": "noindex" }, continue: true }

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
const pathPattern = (path) => (path === "/" ? "/" : `${escapeRegex(path)}/?`)

/**
 * Patch a Vercel Build Output config so `Accept: text/markdown` gets each page's `.md` twin,
 * unknown paths get `/404.md` with status 404, and negotiated responses carry `Vary: Accept`.
 * `markdownFiles` are root-relative paths such as `/index.md`, `/blog/x.md` and `/404.md`.
 */
export function patchConfig(config, markdownFiles) {
  const routes = config.routes ?? []
  if (!markdownFiles.includes(NOT_FOUND_FILE))
    throw new Error(`markdown negotiation: ${NOT_FOUND_FILE} was not built`)
  const pages = markdownFiles.flatMap((file) => {
    const path = negotiatedPathFor(file)
    return path === null ? [] : [{ path, file }]
  })
  if (!pages.some(({ path }) => path === "/"))
    throw new Error("markdown negotiation: /index.md was not built")
  const filesystem = routes.findIndex((route) => route.handle === "filesystem")
  if (filesystem === -1)
    throw new Error('markdown negotiation: no {handle:"filesystem"} route in config.json')

  const negotiated = {
    src: `^(?:${pages.map(({ path }) => pathPattern(path)).join("|")})$`,
    headers: vary,
    continue: true,
  }
  const twins = pages.map(({ path, file }) => ({
    src: `^${pathPattern(path)}$`,
    has: acceptsMarkdown,
    dest: file,
  }))
  const missed = [
    { src: "^/.*$", headers: vary, continue: true },
    { src: "^/(?!api/|_image|_server-islands/).*$", has: acceptsMarkdown, dest: NOT_FOUND_FILE, status: 404 },
  ]

  const patched = [negotiated, noindexTwins, ...twins, ...routes]
  patched.splice(patched.indexOf(routes[filesystem]) + 1, 0, ...missed)

  const overrides = { ...config.overrides }
  for (const file of [...pages.map(({ file }) => file), NOT_FOUND_FILE, ...MARKDOWN_TEXT_FILES]) {
    overrides[file.slice(1)] = { contentType: MARKDOWN_TYPE }
  }
  return { ...config, routes: patched, overrides }
}

/**
 * Fail unless every scanned `.md` file came from a markdown endpoint, so no other source can
 * add a twin. `assets` is astro:build:done's route-to-output-URLs map.
 */
export function assertOwnedMarkdown(markdownFiles, assets, dir) {
  const emitted = new Set()
  for (const route of MARKDOWN_ROUTES) {
    const urls = assets.get(route)
    if (!urls) throw new Error(`markdown negotiation: no build output for the ${route} route`)
    for (const url of urls)
      emitted.add(`/${relative(fileURLToPath(dir), fileURLToPath(url)).split(sep).join("/")}`)
  }
  const strays = markdownFiles.filter((file) => !emitted.has(file))
  if (strays.length > 0)
    throw new Error(
      `markdown negotiation: ${strays.join(", ")} not emitted by ${MARKDOWN_ROUTES.join(" or ")}`,
    )
}

async function listMarkdownFiles(dir) {
  const entries = await readdir(dir, { recursive: true })
  return entries
    .filter((entry) => entry.endsWith(".md"))
    .map((entry) => `/${entry.split("\\").join("/")}`)
    .sort()
}

/** Astro integration; register after the Vercel adapter, which writes config.json in its own build:done. */
export default function markdownNegotiation() {
  let root
  return {
    name: "markdown-negotiation",
    hooks: {
      "astro:config:done": ({ config }) => {
        root = config.root
      },
      "astro:build:done": async ({ dir, assets, logger }) => {
        const file = new URL("./.vercel/output/config.json", root)
        const markdownFiles = await listMarkdownFiles(fileURLToPath(dir))
        assertOwnedMarkdown(markdownFiles, assets, dir)
        const config = patchConfig(JSON.parse(await readFile(file, "utf8")), markdownFiles)
        await writeFile(file, `${JSON.stringify(config, null, 2)}\n`)
        logger.info(
          `${markdownFiles.length} markdown files negotiated; Vary route src is ${config.routes[0].src.length} chars`,
        )
      },
    },
  }
}
