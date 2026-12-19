// Browser gate for the manifest (docs/design-system.md): serves dist/client and visits
// representative routes at four widths. Run after `npm run build`.
//
// Scoped-out assertions (none today). If a page cannot pass until its slice lands, list the
// route in SCOPED below with the slice that restores it; the entry must go when the slice does.
import { AxeBuilder } from "@axe-core/playwright"
import fs from "node:fs"
import http from "node:http"
import path from "node:path"
import { chromium } from "playwright"

const DIST = new URL("../dist/client/", import.meta.url).pathname
const WIDTHS = [375, 768, 1280, 1536]
const ROUTES = [
  "/",
  "/resume/",
  "/contact/",
  "/projects/",
  "/about/",
  "/blog/",
  "/blog/archive/",
  "/blog/an-automated-blogroll-with-jekyll/",
  "/movies/",
  "/movies/recommendations/",
  "/movies/tt0022100/",
  "/mixes/",
  "/imprint/",
  "/this-page-does-not-exist/", // 404
]
// route -> { check: slice that restores it }. Empty: every route passes every check.
const SCOPED = {}

// Fixed elements the manifest allows over content. The movie modal is its own route.
const ALLOWED_FIXED = ["scroll-progress", "back-to-top"]
const MODAL_ROUTE = /^\/movies\/tt\d+\/$/

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".xml": "application/xml",
  ".txt": "text/plain",
  ".flac": "audio/flac",
  ".ico": "image/x-icon",
}

function serve(root) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost")
    const rel = decodeURIComponent(url.pathname)
    const candidates = rel.endsWith("/")
      ? [path.join(rel, "index.html")]
      : [rel, path.join(rel, "index.html")]
    const found = candidates
      .map((c) => path.join(root, c))
      .find((f) => f.startsWith(root) && fs.existsSync(f) && fs.statSync(f).isFile())
    const file = found ?? path.join(root, "404.html")
    res.writeHead(found ? 200 : 404, {
      "content-type": MIME[path.extname(file)] ?? "application/octet-stream",
    })
    fs.createReadStream(file).pipe(res)
  })
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)))
}

// Below 768 the nav is one Menu disclosure: opens, reaches Contact, Escape closes and returns focus.
async function checkMenu(page, width) {
  await page.goto(base + "/about/", { waitUntil: "load" })
  const toggle = page.locator("header .site-nav-toggle")
  const first = page.locator("header .site-nav-list a").first()
  const contact = page.locator("header .site-nav-list a", { hasText: "Contact" })
  const expanded = async () => (await toggle.getAttribute("aria-expanded")) === "true"
  const focusOnToggle = () => toggle.evaluate((el) => el === document.activeElement)
  if (await contact.isVisible()) fail("/about/", width, "menu items visible before opening the Menu")
  await toggle.click()
  if (!(await expanded()) || !(await contact.isVisible()))
    fail("/about/", width, "Menu does not open to show Contact")

  // Escape from inside the list must close it and put focus back on the toggle.
  await page.keyboard.press("Tab")
  if (!(await first.evaluate((el) => el === document.activeElement)))
    fail("/about/", width, "Tab from the toggle must reach the first menu link")
  await page.keyboard.press("Escape")
  if ((await expanded()) || !(await focusOnToggle()))
    fail("/about/", width, "Escape must close the Menu and return focus to the toggle")

  // Outside click with focus inside the list: a non-focusable target, so only the click handler can close it.
  await toggle.click()
  await first.focus()
  await page.locator("main").click({ position: { x: 5, y: 5 } })
  if (await expanded()) fail("/about/", width, "outside click must close the Menu")
}

const failures = []
const fail = (route, width, message) => failures.push(`${route} @${width}: ${message}`)
const scoped = (route, check) => SCOPED[route]?.includes(check)

if (!fs.existsSync(DIST)) {
  console.error("dist/client is missing; run `npm run build` first")
  process.exit(1)
}

const server = await serve(DIST)
const base = `http://127.0.0.1:${server.address().port}`
const browser = await chromium.launch()

try {
  for (const width of WIDTHS) {
    const context = await browser.newContext({ viewport: { width, height: 900 } })
    const page = await context.newPage()
    for (const route of ROUTES) {
      await page.goto(base + route, { waitUntil: "load" })
      const modal = MODAL_ROUTE.test(route)

      // 1. No horizontal overflow.
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      if (overflow > 0 && !scoped(route, "overflow"))
        fail(route, width, `horizontal overflow of ${overflow}px`)

      // 1b. An element with [hidden] never renders (display rules must not override it).
      const shownHidden = await page.evaluate(() =>
        [...document.querySelectorAll("[hidden]")]
          .filter((el) => el.getClientRects().length > 0)
          .map((el) => `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}`),
      )
      if (shownHidden.length > 0) fail(route, width, `[hidden] element rendered: ${shownHidden.join(", ")}`)

      // 1c. The brand link is named exactly by the site name (no mark glyph, no duplicated text).
      const brand = page.locator(".site-header").getByRole("link", { name: "Gil Desmarais", exact: true })
      if ((await brand.count()) !== 1) fail(route, width, `brand link name is not exactly "Gil Desmarais"`)
      else if (route === "/") console.log(`a11y ${width}px: link name "Gil Desmarais" (exact, one match)`)

      // 1d. Header brand: the wordmark bracket shows at every width, no [G lockup, and the link is a full tap target.
      const brandShape = await page.evaluate(() => {
        const vis = (sel) => {
          const el = document.querySelector(`.site-header ${sel}`)
          return !!el && el.getClientRects().length > 0
        }
        const link = document.querySelector(".site-header .site-nav-brand")
        const tap = parseFloat(getComputedStyle(document.documentElement).fontSize) * 2.75
        return {
          bracket: vis("[data-bracket]"),
          lockup: !!document.querySelector(".site-header .site-nav-brand [data-mark]"),
          tall: link.getBoundingClientRect().height >= tap - 0.5, // sub-pixel line rounding
        }
      })
      if (!brandShape.bracket || brandShape.lockup)
        fail(
          route,
          width,
          `brand ${brandShape.bracket ? "shows" : "lacks"} the bracket, [G lockup ${brandShape.lockup ? "present" : "absent"}`,
        )
      else if (route === "/") console.log(`brand ${width}px: bracket wordmark shown, no [G lockup`)
      if (!brandShape.tall) fail(route, width, "brand link is shorter than --size-tap-min")

      // 2. Nothing fixed over content beyond the allowed set.
      const fixed = await page.evaluate(
        ({ allowed, modal }) =>
          [...document.querySelectorAll("body *")]
            .filter((el) => {
              const style = getComputedStyle(el)
              if (style.position !== "fixed" || style.display === "none" || style.visibility === "hidden")
                return false
              if (allowed.includes(el.id)) return false
              if (modal && el.classList.contains("modal-backdrop")) return false
              return true
            })
            .map(
              (el) =>
                `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${el.className ? `.${String(el.className).split(" ")[0]}` : ""}`,
            ),
        { allowed: ALLOWED_FIXED, modal },
      )
      if (fixed.length > 0 && !scoped(route, "fixed"))
        fail(route, width, `position:fixed over content: ${fixed.join(", ")}`)

      // 3. Visible focus ring on the visible nav links and the primary action.
      if (!scoped(route, "focus")) {
        const targets = await page.evaluate(() => {
          const visible = (el) =>
            el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden"
          const nav = [...document.querySelectorAll("header :is(a[href], button)")]
            .filter(visible)
            .map((_, i) => ({ scope: "header :is(a[href], button)", index: i }))
          const primary = "main .btn--primary"
          return { nav, primary }
        })
        const ring = async (locator, label) => {
          await page.keyboard.press("Tab") // keyboard modality, so :focus-visible applies
          await locator.focus()
          const style = await locator.evaluate((el) => {
            const s = getComputedStyle(el)
            return {
              style: s.outlineStyle,
              width: s.outlineWidth,
              color: s.outlineColor,
              offset: s.outlineOffset,
            }
          })
          if (
            style.style !== "solid" ||
            style.width !== "2px" ||
            style.color !== "rgb(255, 136, 0)" ||
            style.offset !== "2px"
          ) {
            fail(
              route,
              width,
              `${label} focus ring is ${JSON.stringify(style)}, expected 2px solid accent, 2px offset`,
            )
          }
        }
        const navLinks = page.locator("header :is(a[href], button)")
        for (let i = 0; i < targets.nav.length; i++) {
          const link = navLinks.nth(i)
          if (await link.isVisible()) await ring(link, `nav link "${(await link.textContent())?.trim()}"`)
        }
        const primary = page.locator(targets.primary).first()
        if (await primary.count()) await ring(primary, "primary action")
        await page.evaluate(() => document.activeElement?.blur())
      }

      // 4. Target size: 24px for every header and footer link, 44px for controls.
      if (!scoped(route, "target")) {
        const small = await page.evaluate(() => {
          const visible = (el) =>
            el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden"
          const box = (el) => el.getBoundingClientRect()
          const label = (el) =>
            `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""} "${(el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 20)}"`
          const out = []
          for (const el of document.querySelectorAll(".site-header a, .site-footer a")) {
            if (visible(el) && box(el).height < 24)
              out.push(`${label(el)} is ${Math.round(box(el).height)}px high, needs 24`)
          }
          for (const el of document.querySelectorAll(
            "button, input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, .btn",
          )) {
            if (visible(el) && !el.closest(".sr-only") && (box(el).height < 44 || box(el).width < 24)) {
              out.push(
                `${label(el)} is ${Math.round(box(el).width)}x${Math.round(box(el).height)}px, needs 44 high`,
              )
            }
          }
          return out
        })
        for (const message of small) fail(route, width, `target size: ${message}`)
      }

      // 5. No serious or critical axe violations.
      if (!scoped(route, "axe")) {
        const { violations } = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
          .analyze()
        for (const v of violations.filter((x) => x.impact === "serious" || x.impact === "critical")) {
          fail(
            route,
            width,
            `axe ${v.impact} ${v.id}: ${v.nodes
              .slice(0, 2)
              .map((n) => n.target.join(" "))
              .join(" | ")}`,
          )
        }
      }
    }
    if (width < 768) await checkMenu(page, width)
    await context.close()
  }
} finally {
  await browser.close()
  server.close()
}

if (failures.length > 0) {
  console.error(`Layout check failed (${failures.length}):`)
  for (const message of failures) console.error(`- ${message}`)
  process.exit(1)
}
console.log(
  `Layout check passed: ${ROUTES.length} routes at ${WIDTHS.join("/")} (overflow, fixed chrome, focus ring, axe).`,
)
