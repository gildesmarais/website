import { readdir, readFile, writeFile } from "node:fs/promises"
import { fileURLToPath } from "node:url"
import { negotiatedPathFor } from "../src/seo.ts"

const MARKDOWN_TYPE = "text/markdown; charset=utf-8"
const NOT_FOUND_FILE = "/404.md"
// Their endpoints declare text/markdown; static output would serve them as text/plain.
const MARKDOWN_TEXT_FILES = ["/llms.txt", "/llms-full.txt"]
// Static routing has no q-value logic: any listed text/markdown wins, as agents send it.
const acceptsMarkdown = [
  { type: "header", key: "accept", value: { re: "(?:^|[\\s,])text/markdown(?:[\\s;,]|$)" } },
]
const vary = { Vary: "Accept" }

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

  const patched = [negotiated, ...twins, ...routes]
  patched.splice(patched.indexOf(routes[filesystem]) + 1, 0, ...missed)

  const overrides = { ...config.overrides }
  for (const file of [...pages.map(({ file }) => file), NOT_FOUND_FILE, ...MARKDOWN_TEXT_FILES]) {
    overrides[file.slice(1)] = { contentType: MARKDOWN_TYPE }
  }
  return { ...config, routes: patched, overrides }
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
      "astro:build:done": async ({ dir, logger }) => {
        const file = new URL("./.vercel/output/config.json", root)
        const markdownFiles = await listMarkdownFiles(fileURLToPath(dir))
        const config = patchConfig(JSON.parse(await readFile(file, "utf8")), markdownFiles)
        await writeFile(file, `${JSON.stringify(config, null, 2)}\n`)
        logger.info(
          `${markdownFiles.length} markdown files negotiated; Vary route src is ${config.routes[0].src.length} chars`,
        )
      },
    },
  }
}
