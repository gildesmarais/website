import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, "..")
const distClient = path.join(root, "dist", "client")
const vercelConfigPath = path.join(root, ".vercel", "output", "config.json")
const siteOrigin = "https://gil.desmarais.de"
const skillsDoctrineUrl = "https://github.com/gildesmarais/dotfiles/tree/master/agents/skills#skills" // keep in sync with src/data/site.ts

const errors = []

function fail(message) {
  errors.push(message)
}

function read(relOrAbs) {
  const abs = path.isAbsolute(relOrAbs) ? relOrAbs : path.join(distClient, relOrAbs)
  if (!fs.existsSync(abs)) {
    fail(`Missing file: ${path.relative(root, abs)}`)
    return null
  }
  return fs.readFileSync(abs, "utf8")
}

function stripToText(html) {
  let text = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
  text = text.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
  text = text.replace(/<[^>]+>/g, " ")
  return text.replace(/\s+/g, " ").trim()
}

function urlToDistFile(urlString) {
  let pathname
  try {
    const url = new URL(urlString, siteOrigin)
    if (url.origin !== siteOrigin) return null
    pathname = url.pathname
  } catch {
    return null
  }

  if (pathname.endsWith("/")) {
    return pathname === "/" ? "index.html" : `${pathname.slice(1)}index.html`
  }

  const bare = pathname.replace(/^\//, "")
  if (!bare) return "index.html"
  if (path.extname(bare)) return bare
  return `${bare}/index.html`
}

function extractMarkdownHrefs(markdown) {
  const hrefs = []
  for (const match of markdown.matchAll(/\[[^\]]*\]\(([^)\s]+)\)/g)) {
    hrefs.push(match[1])
  }
  return hrefs
}

function sitemapChildPaths(indexXml) {
  const locs = [...indexXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim())
  const children = []
  for (const loc of locs) {
    let pathname
    try {
      pathname = new URL(loc, siteOrigin).pathname
    } catch {
      fail(`sitemap-index loc is not a URL: ${loc}`)
      continue
    }
    const file = pathname.replace(/^\//, "")
    if (!file.endsWith(".xml")) {
      fail(`sitemap-index child is not an xml path: ${loc}`)
      continue
    }
    children.push(file)
  }
  return children
}

// --- Endpoint checks ---

if (!fs.existsSync(distClient)) {
  console.error(`Expected build output at ${path.relative(root, distClient)}. Run npm run build first.`)
  process.exit(1)
}

const feed = read("feed.xml")
if (feed) {
  const withoutDecl = feed.replace(/^<\?xml[^?]*\?>\s*/i, "").replace(/^<\?xml-stylesheet[^?]*\?>\s*/i, "")
  if (!/^<rss\b/i.test(withoutDecl.trimStart())) {
    fail("feed.xml root element is not <rss>")
  }
  // Browsers are removing XSLT: the feed is styled by CSS, and its links are XHTML elements with a default namespace.
  const sheet = feed.match(/<\?xml-stylesheet\s+([^?]*)\?>/i)?.[1] ?? ""
  const href = sheet.match(/href="([^"]+)"/)?.[1]
  if (!href || !/type="text\/css"/.test(sheet)) {
    fail('feed.xml needs <?xml-stylesheet href="…" type="text/css"?>')
  } else if (!fs.existsSync(path.join(distClient, href.replace(/^\//, "")))) {
    fail(`feed.xml stylesheet ${href} is missing from dist`)
  } else if (
    !/@namespace\s+h\s/.test(fs.readFileSync(path.join(distClient, href.replace(/^\//, "")), "utf8"))
  ) {
    fail(`${href} lacks @namespace h`)
  }
  if (!feed.includes('<channel><p xmlns="http://www.w3.org/1999/xhtml" class="about">'))
    fail("feed.xml channel explainer is missing")
  const itemCount = (feed.match(/<item>/g) ?? []).length
  const postLinks = [
    ...feed.matchAll(/<a xmlns="http:\/\/www\.w3\.org\/1999\/xhtml" href="(\/blog\/[^"]+)"/g),
  ].map((m) => m[1])
  if (postLinks.length !== itemCount)
    fail(`feed.xml has ${itemCount} items but ${postLinks.length} "Read the post" links`)
  for (const href of postLinks) {
    if (!fs.existsSync(path.join(distClient, href, "index.html")))
      fail(`feed.xml links to ${href}, which is not in dist`)
  }
  if (!/<rss\b[^>]*\sxmlns:atom="http:\/\/www\.w3\.org\/2005\/Atom"/.test(feed))
    fail("feed.xml does not declare xmlns:atom on <rss>")
  if (
    !feed.includes(
      '<atom:link href="https://gil.desmarais.de/feed.xml" rel="self" type="application/rss+xml"/>',
    )
  )
    fail("feed.xml lacks the atom:link rel=self to its own URL")
  if (/<h:/.test(feed))
    fail("feed.xml uses a prefixed XHTML namespace; declare it as a default namespace on the element")
}

const listDist = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const abs = path.join(dir, e.name)
    return e.isDirectory() ? listDist(abs) : [abs]
  })
for (const abs of listDist(distClient)) {
  const rel = path.relative(distClient, abs)
  if (rel.endsWith(".xsl")) fail(`${rel}: XSLT stylesheets are gone, style the feed with CSS`)
  else if (/\.(xml|html|css|js|mjs|txt|json)$/.test(rel) && /\.xsl\b/.test(fs.readFileSync(abs, "utf8")))
    fail(`${rel}: references an .xsl stylesheet`)
}

const homeHtml = read("index.html")
if (homeHtml && !/type=["']application\/rss\+xml["']/.test(homeHtml)) {
  fail("index.html head does not advertise application/rss+xml")
}

const llmsTxt = read("llms.txt")
if (llmsTxt) {
  for (const href of extractMarkdownHrefs(llmsTxt)) {
    const rel = urlToDistFile(href)
    if (rel === null) continue
    const abs = path.join(distClient, rel)
    if (!fs.existsSync(abs)) {
      fail(`llms.txt internal link missing in dist: ${href} → ${rel}`)
    }
  }
}

const sitemapIndex = read("sitemap-index.xml")
if (sitemapIndex) {
  const childFiles = sitemapChildPaths(sitemapIndex)
  if (childFiles.length === 0) {
    fail("sitemap-index.xml lists no child sitemaps")
  }
  for (const childFile of childFiles) {
    const sitemap = read(childFile)
    if (!sitemap) continue
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim())
    for (const loc of locs) {
      const rel = urlToDistFile(loc)
      if (rel === null) {
        fail(`sitemap URL outside site origin: ${loc}`)
        continue
      }
      const html = read(rel)
      if (html && /\bnoindex\b/i.test(html)) {
        fail(`sitemap URL HTML carries noindex: ${loc}`)
      }
    }
  }
}

const robots = read("robots.txt")
if (robots && !/sitemap:\s*https:\/\/gil\.desmarais\.de\/sitemap/i.test(robots)) {
  fail("robots.txt does not reference the sitemap")
}

if (fs.existsSync(vercelConfigPath)) {
  const config = JSON.parse(fs.readFileSync(vercelConfigPath, "utf8"))
  const routes = Array.isArray(config.routes) ? config.routes : []
  const wellKnown = routes.find(
    (route) =>
      typeof route.src === "string" &&
      /well-known\/llms\\.txt/.test(route.src) &&
      Number(route.status) === 301 &&
      route.headers?.Location === "/llms.txt",
  )
  if (!wellKnown) {
    fail(".vercel/output/config.json missing 301 for /.well-known/llms.txt with Location /llms.txt")
  }
  // Accept: text/markdown negotiation (scripts/markdown-negotiation.mjs).
  if (!routes.some((route) => route.dest === "/index.md" && route.src === "^/$" && route.has)) {
    fail(".vercel/output/config.json does not route Accept: text/markdown on / to /index.md")
  }
  if (!routes.some((route) => route.dest === "/404.md" && Number(route.status) === 404 && route.has)) {
    fail(".vercel/output/config.json does not answer unknown paths with /404.md for Accept: text/markdown")
  }
  if (!routes.some((route) => route.headers?.["X-Robots-Tag"] === "noindex" && route.src === "^/.+\\.md$")) {
    fail(".vercel/output/config.json does not mark directly requested .md twins X-Robots-Tag: noindex")
  }
  if (config.overrides?.["index.md"]?.contentType !== "text/markdown; charset=utf-8") {
    fail(".vercel/output/config.json does not serve index.md as text/markdown")
  }
} else {
  fail("Missing .vercel/output/config.json (adapter redirect output)")
}

const notFoundMarkdown = read("404.md")
if (notFoundMarkdown) {
  for (const target of [`${siteOrigin}/llms.txt`, `${siteOrigin}/sitemap-index.xml`]) {
    if (!extractMarkdownHrefs(notFoundMarkdown).includes(target)) fail(`404.md does not link ${target}`)
  }
}

const notFoundHtml = read("404.html")
if (notFoundHtml && !/\bnoindex\b/i.test(notFoundHtml)) {
  fail("404.html lacks noindex")
}

// --- Narrative checks ---

const bannedPatterns = [
  { label: "translat", regex: /translat/i },
  { label: "roadmap", regex: /roadmap/i },
  { label: "Staff-level", regex: /Staff-level/ },
  { label: "incremental delivery", regex: /incremental delivery/i },
  { label: "guide teams", regex: /guide teams/i },
  { label: "(hands-on)", regex: /\(hands-on\)/ },
  { label: String.raw`\bleading\b`, regex: /\bleading\b/ },
  {
    label: String.raw`\blead(s)? (teams|engineers|people)\b`,
    regex: /\bleads? (teams|engineers|people)\b/i,
  },
]

/** Case-sensitive product names banned on hiring surfaces. */
const bannedAiToolNames = [
  "ChatGPT",
  "Claude",
  "Copilot",
  "Cursor",
  "Gemini",
  "OpenAI",
  "Anthropic",
  "Perplexity",
  "Midjourney",
  "GPT-4",
  "GPT-5",
]

const narrativeTargets = [
  { label: "/", file: "index.html", kind: "html" },
  { label: "/resume/", file: "resume/index.html", kind: "html" },
  { label: "/contact/", file: "contact/index.html", kind: "html" },
  { label: "/about/", file: "about/index.html", kind: "html" },
  { label: "/projects/", file: "projects/index.html", kind: "html" },
  { label: "llms.txt", file: "llms.txt", kind: "text" },
  { label: "llms-full.txt", file: "llms-full.txt", kind: "text" },
  // Markdown twins served to Accept: text/markdown.
  ...fs
    .readdirSync(distClient, { recursive: true })
    .filter((file) => file.endsWith(".md"))
    .map((file) => ({ label: file, file, kind: "text" })),
]

for (const target of narrativeTargets) {
  const raw = read(target.file)
  if (raw === null) continue
  const text = target.kind === "html" ? stripToText(raw) : raw

  for (const { label, regex } of bannedPatterns) {
    if (regex.test(text)) {
      fail(`narrative banned term "${label}" found in ${target.label}`)
    }
  }

  for (const name of bannedAiToolNames) {
    if (text.includes(name)) {
      fail(`narrative banned AI tool name "${name}" found in ${target.label}`)
    }
  }
}

// The résumé is a rendering of the career profile, which carries no employer or brand names.
const resumeHtml = read("resume/index.html") // fails the check when missing
if (resumeHtml !== null) {
  const resumeText = stripToText(resumeHtml)
  // The names live in the repo Actions variable RESUME_BANNED_NAMES (this repo is public); see AGENTS.md.
  const bannedNames = (process.env.RESUME_BANNED_NAMES ?? "")
    .split(/[\n,]/)
    .map((name) => name.trim())
    .filter(Boolean)
  if (bannedNames.length === 0) {
    if (process.env.CI) fail("RESUME_BANNED_NAMES is not set; the /resume/ employer-name check cannot run")
    else console.warn("check-dist: RESUME_BANNED_NAMES not set; skipping the /resume/ employer-name check")
  }
  bannedNames.forEach((name, index) => {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    // Report the index only: CI logs are public.
    if (new RegExp(`\\b${escaped}\\b`, "i").test(resumeText))
      fail(`banned name #${index + 1} found in /resume/`)
  })
  if (!resumeHtml.includes(`href="${skillsDoctrineUrl}"`)) fail("/resume/ does not link the skills doctrine")
}

if (homeHtml) {
  const heroMatch = homeHtml.match(/<header class="hero"[^>]*>[\s\S]*?<p[^>]*>([\s\S]*?)<\/p>/i)
  if (!heroMatch) {
    fail("homepage missing the hero subtitle")
  } else {
    const heroText = stripToText(heroMatch[1])
    const hasCapitalI = /\b(I|I'm|I've|I'd)\b/.test(heroText)
    const hasOtherFirstPerson = /\b(me|my|mine|we|our|ours|myself)\b/i.test(heroText)
    if (hasCapitalI || hasOtherFirstPerson) {
      fail("hero subtitle on / contains a first-person pronoun")
    }
  }
}

function jsonLdBlocks(html, label) {
  const blocks = []
  for (const m of html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      blocks.push(JSON.parse(m[1]))
    } catch {
      fail(`${label}: JSON-LD does not parse`)
    }
  }
  return blocks
}

const previewTargets = [
  { label: "/", file: "index.html" },
  { label: "/resume", file: "resume/index.html", card: "/og/resume.png" },
  { label: "/projects", file: "projects/index.html", card: "/og/projects.png" },
]
const blogDir = path.join(distClient, "blog")
const postDirs = fs.existsSync(blogDir)
  ? fs.readdirSync(blogDir).filter((d) => fs.existsSync(path.join(blogDir, d, "index.html")))
  : []
let postCount = 0
for (const d of postDirs) {
  const file = `blog/${d}/index.html`
  const html = read(file)
  if (html && jsonLdBlocks(html, file).some((b) => b["@type"] === "BlogPosting")) {
    previewTargets.push({ label: `/blog/${d}`, file, post: true, card: `/og/${d}.png` })
    postCount++
  }
}
if (postCount === 0) fail("no built blog post contains BlogPosting JSON-LD")

const MIN_CARD_BYTES = 4 * 1024
// A card file must exist in dist and be a 1200x630 PNG (IHDR: width and height at bytes 16 and 20).
function assertCardPng(label, pathname) {
  const file = path.join(distClient, pathname)
  if (!fs.existsSync(file)) return fail(`${label}: og:image file missing in dist: ${pathname}`)
  const head = fs.readFileSync(file).subarray(0, 24)
  if (head.subarray(1, 4).toString("latin1") !== "PNG") return fail(`${label}: ${pathname} is not a PNG`)
  if (head.readUInt32BE(16) !== 1200 || head.readUInt32BE(20) !== 630) {
    fail(`${label}: ${pathname} must be 1200x630, is ${head.readUInt32BE(16)}x${head.readUInt32BE(20)}`)
  }
  // Second net behind the generator's font check: a card of tofu boxes is about 1 KB, real cards 15 KB+.
  const size = fs.statSync(file).size
  if (size < MIN_CARD_BYTES)
    fail(`${label}: ${pathname} is ${size} bytes, under ${MIN_CARD_BYTES}: fonts likely not loaded`)
}

// Feed items carry the post card as a reader thumbnail; the channel carries a logo.
if (feed) {
  if (!/<rss\b[^>]*\sxmlns:media="http:\/\/search\.yahoo\.com\/mrss\/"/.test(feed))
    fail("feed.xml does not declare xmlns:media on <rss>")
  if (
    !/<channel>.*<image><url>https:\/\/[^<]+\.png<\/url><title>[^<]+<\/title><link>https:\/\/[^<]+<\/link>/.test(
      feed,
    )
  )
    fail("feed.xml channel lacks an <image> with url, title and link")
  for (const item of feed.split("<item>").slice(1)) {
    const url = item.match(
      /<media:content url="https:\/\/[^/"]+(\/og\/[^"]+\.png)" medium="image" type="image\/png" width="1200" height="630"\/>/,
    )?.[1]
    if (!url) fail("feed.xml item lacks a 1200x630 media:content card")
    else assertCardPng("feed.xml media:content", url)
  }
}

for (const target of previewTargets) {
  const html = read(target.file)
  if (!html) continue
  if (!/<meta property="og:image" content="https:\/\/[^"]+"/.test(html)) {
    fail(`${target.label}: og:image missing or not an absolute https URL`)
  }
  // Posts, /resume and /projects carry their own generated card; every other page keeps the default.
  const ogImage = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1]
  const expectedCard = `${siteOrigin}${target.card ?? "/og-default.png"}`
  if (ogImage !== expectedCard) fail(`${target.label}: og:image is ${ogImage}, expected ${expectedCard}`)
  else assertCardPng(target.label, new URL(ogImage).pathname)
  for (const prop of ["og:image:width", "og:image:height", "og:image:alt"]) {
    if (!html.includes(`<meta property="${prop}" content="`)) fail(`${target.label}: ${prop} missing`)
  }
  if (!html.includes(`<meta name="twitter:image" content="${expectedCard}"`)) {
    fail(`${target.label}: twitter:image must match og:image`)
  }
  if (!/<meta name="twitter:site" content="@[^"]+"/.test(html)) {
    fail(`${target.label}: twitter:site missing`)
  }
  const blocks = jsonLdBlocks(html, target.label)
  const persons = blocks.filter((b) => b["@type"] === "Person")
  if (persons.length !== 1) {
    fail(`${target.label}: expected exactly one Person JSON-LD node, found ${persons.length}`)
  }
  const [person] = persons
  if (!person?.jobTitle || !person?.homeLocation || !person?.knowsAbout?.length) {
    fail(`${target.label}: Person JSON-LD needs jobTitle, homeLocation, knowsAbout`)
  }
  if (typeof person?.image !== "string" || !person.image.startsWith(`${siteOrigin}/`)) {
    fail(`${target.label}: Person.image must be an absolute ${siteOrigin} URL`)
  } else if (!fs.existsSync(path.join(distClient, new URL(person.image).pathname))) {
    fail(`${target.label}: Person.image file missing in dist: ${person.image}`)
  }
  if (target.post && !blocks.some((b) => b["@type"] === "BlogPosting" && b.datePublished)) {
    fail(`${target.label}: BlogPosting JSON-LD with datePublished missing`)
  }
}

function htmlFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const abs = path.join(dir, entry.name)
    if (entry.isDirectory()) return htmlFiles(abs)
    return entry.name.endsWith(".html") ? [abs] : []
  })
}
// Every indexable page names itself as canonical (absolute https, trailing-slash form as in the sitemap),
// and og:url repeats it.
for (const abs of htmlFiles(distClient).filter((f) => path.basename(f) === "index.html")) {
  const rel = path.relative(distClient, abs)
  const html = fs.readFileSync(abs, "utf8")
  if (/<meta name="robots" content="[^"]*noindex/.test(html)) continue
  const route = `/${rel.replace(/index\.html$/, "")}`
  const expected = `${siteOrigin}${route}`
  const canonical = html.match(/<link rel="canonical" href="([^"]*)"/)?.[1]
  if (canonical !== expected) fail(`${route}: canonical is ${canonical}, expected ${expected}`)
  const ogUrl = html.match(/<meta property="og:url" content="([^"]*)"/)?.[1]
  if (ogUrl !== canonical) fail(`${route}: og:url ${ogUrl} must equal the canonical ${canonical}`)

  // Search snippets: description of 120-160 characters (code points), og:description repeats it, title up to 60.
  const decode = (text) =>
    text
      .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
      .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
      .replace(/&quot;/g, '"')
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&")
  const description = decode(html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? "")
  const descriptionLength = [...description].length
  if (descriptionLength < 120 || descriptionLength > 160)
    fail(`${route}: meta description is ${descriptionLength} characters, expected 120-160`)
  const ogDescription = decode(html.match(/<meta property="og:description" content="([^"]*)"/)?.[1] ?? "")
  if (ogDescription !== description) fail(`${route}: og:description must equal the meta description`)
  const pageTitle = decode(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? "")
  if ([...pageTitle].length > 60)
    fail(`${route}: <title> is ${[...pageTitle].length} characters, expected at most 60`)
}

// Lighthouse's generic link texts (plus German equivalents); the allowlist is empty on purpose.
const genericLinkTexts = new Set([
  "here",
  "click here",
  "click this",
  "go",
  "link",
  "links",
  "more",
  "read more",
  "learn more",
  "continue",
  "start",
  "right here",
  "this",
  "that",
  "this page",
  "info",
  "details",
  "see more",
  "hier",
  "mehr",
  "weiter",
  "hier klicken",
])
if (fs.existsSync(distClient)) {
  for (const file of htmlFiles(distClient)) {
    const html = fs.readFileSync(file, "utf8")
    for (const match of html.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)) {
      const text = stripToText(match[1]).toLowerCase()
      if (genericLinkTexts.has(text)) fail(`${path.relative(distClient, file)}: generic link text "${text}"`)
    }
  }
}

if (errors.length > 0) {
  console.error("Dist guardrail check failed:")
  for (const message of errors) {
    console.error(`- ${message}`)
  }
  process.exit(1)
}

console.log("Dist guardrails passed: endpoints and hiring narrative checks OK.")
