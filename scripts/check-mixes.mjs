// Behaviour gate for /mixes against dist/client with a mocked file host (Playwright route interception).
// Fixture data only: invented titles, a generated WAV standing in for the audio. Run after `npm run build`.
import { AxeBuilder } from "@axe-core/playwright"
import fs from "node:fs"
import http from "node:http"
import path from "node:path"
import { chromium } from "playwright"

const DIST = new URL("../dist/client/", import.meta.url).pathname
const SHOTS = process.env.MIXES_SHOTS
const HOST = "https://files.desmarais.de"
const SECONDS = 120
const CORS = { "access-control-allow-origin": "*" }

// An invented catalog: one entry with everything, one without duration, one without a moodbar.
const INDEX = [
  {
    slug: "alpha-night",
    file: "alpha night [live].opus",
    title: "Alpha Night",
    date: "2024-03-01",
    tags: ["vinyl", "jam"],
    genres: ["techno"],
    moodbar: "alpha night.moodbar.svg",
    duration: SECONDS,
  },
  {
    slug: "beta-hour",
    file: "beta hour.opus",
    title: "Beta Hour",
    date: "2023-01-10",
    tags: ["digital"],
    genres: ["deep house", "drum & bass"],
    moodbar: "beta hour.moodbar.svg",
  },
  {
    slug: "gamma-bare",
    file: "gamma bare.opus",
    title: "Gamma Bare",
    date: "2022-06-02",
    tags: [],
    duration: 95,
  },
  {
    slug: "broken-one",
    file: "broken one.opus",
    title: "Broken One",
    date: "2021-02-02",
    tags: ["digital"],
    moodbar: "broken one.moodbar.svg",
    duration: 60,
  },
]

function wav(seconds, rate = 8000) {
  const samples = seconds * rate
  const buf = Buffer.alloc(44 + samples * 2)
  buf.write("RIFF", 0)
  buf.writeUInt32LE(36 + samples * 2, 4)
  buf.write("WAVEfmt ", 8)
  buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20)
  buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(rate, 24)
  buf.writeUInt32LE(rate * 2, 28)
  buf.writeUInt16LE(2, 32)
  buf.writeUInt16LE(16, 34)
  buf.write("data", 36)
  buf.writeUInt32LE(samples * 2, 40)
  for (let i = 0; i < samples; i++)
    buf.writeInt16LE(Math.round(3000 * Math.sin((2 * Math.PI * 220 * i) / rate)), 44 + i * 2)
  return buf
}
const AUDIO = wav(SECONDS)

function bar() {
  let stops = ""
  for (let i = 0; i <= 40; i++) {
    const r = 60 + Math.round(195 * Math.abs(Math.sin(i / 3)))
    stops += `<stop offset="${(i / 40) * 100}%" stop-color="rgb(${r},${Math.round(r * 0.5)},30)"/>`
  }
  let d = "M0 48"
  for (let x = 0; x <= 1200; x += 8)
    d += ` L${x} ${48 - 40 * Math.abs(Math.sin(x / 37)) * (0.4 + 0.6 * Math.abs(Math.sin(x / 400)))}`
  for (let x = 1200; x >= 0; x -= 8)
    d += ` L${x} ${48 + 40 * Math.abs(Math.sin(x / 37)) * (0.4 + 0.6 * Math.abs(Math.sin(x / 400)))}`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 96" width="1200" height="96"><defs><linearGradient id="g" x1="0" y1="0" x2="1200" y2="0" gradientUnits="userSpaceOnUse">${stops}</linearGradient></defs><path d="${d} Z" fill="url(#g)"/></svg>`
}

async function mockHost(context, { index = "ok" } = {}) {
  await context.route(`${HOST}/**`, async (route) => {
    const url = new URL(route.request().url())
    const name = decodeURIComponent(url.pathname.slice(1))
    if (name === "index.json") {
      if (index === "fail") return route.abort("failed")
      return route.fulfill({
        status: 200,
        headers: CORS,
        contentType: "application/json",
        body: JSON.stringify(INDEX),
      })
    }
    if (name.endsWith(".moodbar.svg")) {
      if (name.startsWith("beta")) return route.fulfill({ status: 404, headers: CORS, body: "" })
      return route.fulfill({ status: 200, headers: CORS, contentType: "image/svg+xml", body: bar() })
    }
    if (name.startsWith("broken")) return route.fulfill({ status: 404, headers: CORS, body: "" })
    const range = /bytes=(\d+)-(\d*)/.exec(route.request().headers()["range"] ?? "")
    if (range) {
      const start = Number(range[1])
      const end = range[2] ? Number(range[2]) : AUDIO.length - 1
      return route.fulfill({
        status: 206,
        headers: {
          ...CORS,
          "content-range": `bytes ${start}-${end}/${AUDIO.length}`,
          "accept-ranges": "bytes",
        },
        contentType: "audio/wav",
        body: AUDIO.subarray(start, end + 1),
      })
    }
    return route.fulfill({
      status: 200,
      headers: { ...CORS, "accept-ranges": "bytes" },
      contentType: "audio/wav",
      body: AUDIO,
    })
  })
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".json": "application/json",
}
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname)
  const file = [rel, path.join(rel, "index.html")]
    .map((c) => path.join(DIST, c))
    .find((f) => fs.existsSync(f) && fs.statSync(f).isFile())
  res.writeHead(file ? 200 : 404, {
    "content-type": MIME[path.extname(file ?? ".html")] ?? "application/octet-stream",
  })
  fs.createReadStream(file ?? path.join(DIST, "404.html")).pipe(res)
})
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
const base = `http://127.0.0.1:${server.address().port}/mixes/`

const failures = []
const check = (ok, message) => ok || failures.push(message)
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] })
const time = (page) => page.evaluate(() => document.querySelector("#mixes-player input").value).then(Number)

async function open(width, hash = "", options) {
  const context = await browser.newContext({ viewport: { width, height: 900 } })
  await mockHost(context, options)
  const page = await context.newPage()
  await page.goto(base + hash, { waitUntil: "load" })
  return { context, page }
}

async function axe(page, label) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"])
    .analyze()
  for (const v of violations)
    check(v.impact !== "serious" && v.impact !== "critical", `${label}: axe ${v.id}`)
}

try {
  for (const width of [1280, 390]) {
    const { context, page } = await open(width)
    const rows = page.locator("#mixes-list li")
    await rows.first().waitFor()
    check((await rows.count()) === 4, "four rows render")
    check((await rows.first().innerText()).startsWith("Alpha Night"), "newest first")
    check(
      /2024-03-01 · vinyl set, jam session · techno · 2:00/.test(await rows.nth(0).innerText()),
      "row meta with duration",
    )
    check(!/·\s*\d+:\d\d/.test(await rows.nth(1).innerText()), "no duration shown when index.json has none")
    check(
      /2023-01-10 · digital set · deep house, drum & bass$/.test(await rows.nth(1).innerText()),
      "genres sit between kind and duration, joined with commas",
    )
    check(
      (await rows.nth(2).innerText()).replace(/\s+/g, " ").endsWith("2022-06-02 · 1:35"),
      "no genres shown when index.json has none",
    )
    check(!(await page.locator("#mixes-player").isVisible()), "no player before a selection")

    // Click selects, plays, and moves the player into the row.
    await page.locator("#mixes-list a", { hasText: "Beta Hour" }).click()
    const playBtn = page.locator("#mixes-player [data-play]")
    await page.waitForFunction(
      () => document.querySelector("#mixes-player [data-play]")?.textContent === "Pause",
    )
    check((await rows.nth(1).locator("#mixes-player").count()) === 1, "player opens in the selected row")
    check(
      (await rows.nth(1).locator(":scope > a").getAttribute("aria-current")) === "true",
      "aria-current on the row link",
    )
    // No duration in the index: it comes from the audio metadata.
    await page.waitForFunction(() =>
      /\/ 2:00$/.test(document.querySelector("#mixes-player [data-time]").textContent),
    )
    check(await page.locator("#mixes-player img").isHidden(), "missing moodbar leaves the plain bar")
    await playBtn.click()
    await page.waitForFunction(
      () => document.querySelector("#mixes-player [data-play]").textContent === "Play",
    )

    // Keyboard seeking on the slider.
    const seek = page.locator("#mixes-player input")
    await seek.focus()
    const t0 = await time(page)
    await page.keyboard.press("ArrowRight")
    check((await time(page)) === t0 + 5, "ArrowRight seeks +5 s")
    await page.keyboard.press("PageUp")
    check((await time(page)) === t0 + 65, "PageUp seeks +1 min")
    await page.keyboard.press("ArrowLeft")
    check((await time(page)) === t0 + 60, "ArrowLeft seeks -5 s")
    await page.keyboard.press("End")
    check((await time(page)) === SECONDS, "End seeks to the end")
    await page.keyboard.press("Home")
    check((await time(page)) === 0, "Home seeks to the start")
    await page.keyboard.press("Space")
    await page.waitForFunction(
      () => document.querySelector("#mixes-player [data-play]").textContent === "Pause",
    )
    await page.keyboard.press("Space")
    await page.waitForFunction(
      () => document.querySelector("#mixes-player [data-play]").textContent === "Play",
    )
    check(
      /seconds? of 2 minutes/.test((await seek.getAttribute("aria-valuetext")) ?? ""),
      "aria-valuetext is human time",
    )

    // Click on the bar seeks to the clicked share.
    const box = await page.locator("#mixes-player [data-seek]").boundingBox()
    await page.mouse.click(box.x + box.width * 0.5, box.y + box.height / 2)
    const mid = await time(page)
    check(Math.abs(mid - SECONDS / 2) <= 3, `click seeks to the middle (got ${mid})`)
    // Clicks land where the cursor is: seek position and playhead, not the native thumb-inset mapping.
    for (const share of [0.1, 0.5, 0.9]) {
      const x = box.x + box.width * share
      await page.mouse.click(x, box.y + box.height / 2)
      const at = await page.evaluate(() => {
        const bar = document.querySelector("#mixes-player [data-seek]")
        const head = bar.querySelector("[data-head]").getBoundingClientRect()
        const [m, s] = bar.parentElement.querySelector("[data-time]").textContent.split(" / ")[0].split(":")
        return { head: head.left + head.width / 2, clock: Number(m) * 60 + Number(s) }
      })
      check(
        Math.abs(at.clock - SECONDS * share) <= SECONDS * 0.01,
        `click at ${share * 100}% seeks there (got ${at.clock}s)`,
      )
      check(
        Math.abs(at.head - x) <= 2,
        `playhead under the cursor at ${share * 100}% (off by ${Math.abs(at.head - x).toFixed(1)}px)`,
      )
    }
    check((await page.evaluate(() => location.hash)).startsWith("#beta-hour@"), "hash follows the seek")

    // A recording that fails to load shows its own error.
    await page.locator("#mixes-list a", { hasText: "Broken One" }).click()
    await page.locator("#mixes-player [data-error]").waitFor({ state: "visible" })
    await axe(page, `player @${width}`)
    if (SHOTS) {
      await page.locator("#mixes-list a", { hasText: "Alpha Night" }).click()
      await page.waitForFunction(() => document.querySelector("#mixes-player img:not([hidden])"))
      const shot = await page.locator("#mixes-player [data-seek]").boundingBox()
      await page.mouse.click(shot.x + shot.width * 0.4, shot.y + shot.height / 2)
      await page.evaluate(() => document.querySelector("#mixes-player input")?.blur())
      await page.screenshot({ path: path.join(SHOTS, `built-dark-${width}.png`), fullPage: true })
    }
    await context.close()
  }

  // Deep link selects paused and seeks.
  {
    const { context, page } = await open(1280, "#alpha-night@42")
    await page.waitForFunction(() =>
      document.querySelector("#mixes-player [data-time]")?.textContent?.startsWith("0:42"),
    )
    check(
      (await page.locator("#mixes-player [data-play]").textContent()) === "Play",
      "deep link loads paused",
    )
    check(
      (await page.locator("#mixes-list li").first().locator("#mixes-player").count()) === 1,
      "deep link opens the row",
    )
    await page.waitForFunction(() => document.querySelector("#mixes-player img:not([hidden])"))
    await context.close()
  }
  {
    const { context, page } = await open(1280, "#nope@5")
    await page.locator("#mixes-list li").first().waitFor()
    check(!(await page.locator("#mixes-player").isVisible()), "unknown slug is ignored")
    await context.close()
  }

  // File host unreachable: alert and Retry, then recover.
  {
    const { context, page } = await open(1280, "", { index: "fail" })
    await page.locator("#mixes-status[role=alert]").waitFor()
    check(await page.locator("#mixes-retry").isVisible(), "Retry shows when the list fails")
    await axe(page, "error state")
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "built-err-dark-1280.png"), fullPage: true })
    await context.unrouteAll()
    await mockHost(context)
    await page.locator("#mixes-retry").click()
    await page.locator("#mixes-list li").first().waitFor()
    await context.close()
  }

  // No JS: the note, nothing else.
  {
    const context = await browser.newContext({ javaScriptEnabled: false })
    const page = await context.newPage()
    await page.goto(base)
    check(
      (await page.content()).includes("The player needs JavaScript.") &&
        (await page.locator("#mixes-status").isHidden()),
      "no-JS shows the note only",
    )
    await context.close()
  }
} finally {
  await browser.close()
  server.close()
}

const real = failures.filter(Boolean)
if (real.length > 0) {
  console.error(`Mixes check failed (${real.length}):`)
  for (const message of real) console.error(`- ${message}`)
  process.exit(1)
}
console.log("Mixes check passed: states, keyboard and click seek, deep link, error and no-JS fallbacks, axe.")
