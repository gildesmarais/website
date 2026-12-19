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

// An invented catalog: one entry with everything, one without duration, one without a moodbar, three featured.
const INDEX = [
  {
    slug: "alpha-night",
    file: "alpha night [live].opus",
    title: "Alpha Night",
    date: "2024-03-01",
    tags: ["vinyl", "jam"],
    genres: ["techno"],
    note: "Plain <b>text</b> only.",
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
  {
    slug: "delta-peak",
    file: "delta peak.opus",
    title: "Delta Peak",
    date: "2020-05-05",
    tags: ["vinyl"],
    genres: ["techno"],
    featured: 1,
    note: "The one to start with.",
    duration: SECONDS,
  },
  {
    slug: "epsilon-warm",
    file: "epsilon warm.opus",
    title: "Epsilon Warm",
    date: "2019-09-09",
    tags: ["digital"],
    genres: ["deep house"],
    featured: 2,
    note: "Warm and slow, a good first listen.",
    duration: SECONDS,
  },
  {
    slug: "zeta-late",
    file: "zeta late.opus",
    title: "Zeta Late",
    date: "2018-01-01",
    tags: ["jam"],
    genres: ["techno"],
    featured: true,
    duration: SECONDS,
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
const time = (page) =>
  page.evaluate(() => document.querySelector("#mixes-player [data-seek] input").value).then(Number)

async function open(width, hash = "", options = {}) {
  const context = await browser.newContext({ viewport: { width, height: 900 } })
  // iOS keeps audio.volume read-only: the setter does nothing and the getter stays put.
  if (options.fixedVolume)
    await context.addInitScript(() =>
      Object.defineProperty(HTMLMediaElement.prototype, "volume", { get: () => 1, set: () => {} }),
    )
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

const texts = (page, selector) => page.locator(selector).evaluateAll((els) => els.map((el) => el.textContent))
const title = (page, selector) =>
  page.locator(`${selector} > li > a`).evaluateAll((els) => els.map((el) => el.textContent))
const chipState = (page) =>
  page
    .locator("#mixes-genres button")
    .evaluateAll((els) =>
      els.map((el) => `${el.textContent}${el.getAttribute("aria-pressed") === "true" ? "*" : ""}`),
    )
const search = (page) => page.evaluate(() => location.search)
const current = (page) =>
  page.evaluate(
    () => document.querySelector('#mixes a[aria-current="true"]')?.closest("li")?.dataset.slug ?? null,
  )
const ended = (page) =>
  page.evaluate(() => document.getElementById("mixes-audio").dispatchEvent(new Event("ended")))

async function checkStartHere() {
  const { context, page } = await open(1280)
  await page.locator("#mixes-list li").first().waitFor()
  check(
    JSON.stringify(await title(page, "#mixes-start-list")) ===
      JSON.stringify(["Delta Peak", "Epsilon Warm", "Zeta Late"]),
    "Start here lists featured mixes by rank, true last",
  )
  check(
    JSON.stringify(await title(page, "#mixes-list")) ===
      JSON.stringify(["Alpha Night", "Beta Hour", "Gamma Bare", "Broken One"]),
    "More recordings lists the rest, newest first",
  )
  for (const slug of ["delta-peak", "epsilon-warm", "zeta-late"])
    check((await page.locator(`li[data-slug="${slug}"]`).count()) === 1, `${slug} appears once`)
  check(
    (await page.locator("#mixes-more-h").textContent()) === "More recordings",
    "list label follows Start here",
  )
  check(
    (await page.locator("#mixes-count").textContent()) === "7 recordings, newest first",
    "header count without a filter",
  )
  // Notes render as plain text under the title, and are optional.
  check(
    JSON.stringify(await texts(page, "#mixes-start-list li p")) ===
      JSON.stringify(["The one to start with.", "Warm and slow, a good first listen."]),
    "featured notes render",
  )
  check(
    (await page.locator('li[data-slug="alpha-night"] p').textContent()) === "Plain <b>text</b> only." &&
      (await page.locator("#mixes li b").count()) === 0,
    "a note is text, never markup",
  )
  check((await page.locator('li[data-slug="gamma-bare"] p').count()) === 0, "no note, no line")
  // Every row with a moodbar carries a decorative strip; a row without one carries none; no download link.
  const strips = await page
    .locator("#mixes li[data-slug]")
    .evaluateAll((rows) =>
      rows.map((row) => [row.dataset.slug, [...row.querySelectorAll(":scope > img")].map((i) => i.alt)]),
    )
  const withBar = new Set(["alpha-night"])
  check(
    strips.every(([slug, alts]) => (withBar.has(slug) || alts.length <= 1) && alts.every((a) => a === "")),
    "strips are decorative (alt empty)",
  )
  check(
    [...withBar].every((slug) => strips.find(([s]) => s === slug)?.[1].length === 1) &&
      strips.find(([s]) => s === "gamma-bare")?.[1].length === 0,
    "rows with a moodbar have one strip, rows without have none (a strip whose file 404s is dropped)",
  )
  check((await page.locator("#mixes a[download]").count()) === 0, "no download link")
  await context.close()
}

async function checkFilter() {
  const { context, page } = await open(1280)
  await page.locator("#mixes-list li").first().waitFor()
  check(
    JSON.stringify(await chipState(page)) === JSON.stringify(["all*", "techno", "deep house", "drum & bass"]),
    "chips: all plus genres by count, all pressed",
  )
  check(
    (await page.locator("#mixes-genres").getAttribute("role")) === "group",
    "chips sit in a labelled group",
  )

  const chip = (name) => page.locator("#mixes-genres button", { hasText: new RegExp(`^${name}$`) })
  await chip("techno").click()
  check((await chip("techno").getAttribute("aria-pressed")) === "true", "chip is pressed")
  check((await search(page)) === "?genre=techno", "filter writes ?genre=")
  check(
    JSON.stringify(await title(page, "#mixes-start-list")) === JSON.stringify(["Delta Peak", "Zeta Late"]) &&
      JSON.stringify(await title(page, "#mixes-list")) === JSON.stringify(["Alpha Night"]),
    "filter applies to Start here and More recordings",
  )
  check(
    (await page.locator("#mixes-count").textContent()) === "3 of 7 recordings, techno",
    "header count reflects the filter",
  )
  check((await page.locator("#mixes-live").textContent()) === "3 recordings: techno", "result is announced")
  check(await chip("techno").evaluate((el) => document.activeElement === el), "focus stays on the chip")
  await axe(page, "filtered")
  await chip("techno").click()
  check(
    (await search(page)) === "" && (await chipState(page))[0] === "all*",
    "the active chip resets the filter",
  )
  check((await page.locator("#mixes-list li").count()) === 4, "reset restores the list")

  await chip("deep house").click()
  check(
    JSON.stringify(await title(page, "#mixes-start-list")) === JSON.stringify(["Epsilon Warm"]) &&
      JSON.stringify(await title(page, "#mixes-list")) === JSON.stringify(["Beta Hour"]),
    "another genre swaps the filter",
  )
  await chip("drum & bass").click()
  check(await page.locator("#mixes-start").isHidden(), "Start here hides when no pick matches")
  check(
    (await page.locator("#mixes-more-h").textContent()) === "Recordings",
    "label drops More without Start here",
  )
  await chip("all").click()
  check((await search(page)) === "" && (await page.locator("#mixes-start").isVisible()), "all resets")

  // A playing row stays visible when the filter excludes it.
  await page.locator("#mixes-list a", { hasText: "Beta Hour" }).click()
  await chip("techno").click()
  check(
    (await page.locator('li[data-slug="beta-hour"] #mixes-player').count()) === 1 &&
      (await page.locator("#mixes-count").textContent()) === "4 of 7 recordings, techno",
    "the playing row stays when filtered out",
  )
  // Strips: the playing row hides its moodbar strip, the others keep one.
  check(
    await page
      .locator('li[data-slug="beta-hour"] > img')
      .evaluate((el) => getComputedStyle(el).display === "none"),
    "the playing row hides its strip",
  )
  check(
    (await page
      .locator('#mixes li:not(:has(#mixes-player))[data-slug="alpha-night"] > img[alt=""]')
      .count()) === 1,
    "a non-playing row keeps its strip",
  )
  await context.close()

  // URL state: a filter coexists with a deep link; a link outside the filter clears it.
  {
    const { context, page } = await open(1280, "?genre=techno#delta-peak@10")
    await page.waitForFunction(() =>
      document.querySelector("#mixes-player [data-time]")?.textContent?.startsWith("0:10"),
    )
    check(
      (await chipState(page))[1] === "techno*" && (await search(page)) === "?genre=techno",
      "deep link inside the filter keeps it",
    )
    check(
      (await page.locator('li[data-slug="delta-peak"] #mixes-player').count()) === 1 &&
        (await page.locator('li[data-slug="beta-hour"]').count()) === 0,
      "deep link opens its row within the filtered list",
    )
    await context.close()
  }
  {
    const { context, page } = await open(1280, "?genre=techno#beta-hour@10")
    await page.waitForFunction(() =>
      document.querySelector("#mixes-player [data-time]")?.textContent?.startsWith("0:10"),
    )
    check(
      (await chipState(page))[0] === "all*" && (await search(page)) === "",
      "deep link outside the filter clears it",
    )
    check((await page.evaluate(() => location.hash)).startsWith("#beta-hour"), "the hash survives the clear")
    check((await page.locator("#mixes-list li").count()) === 4, "the full list shows after the clear")
    await context.close()
  }
  {
    const { context, page } = await open(1280, "?genre=bogus")
    await page.locator("#mixes-list li").first().waitFor()
    check((await chipState(page))[0] === "all*", "an unknown genre is ignored")
    await context.close()
  }
  if (SHOTS) {
    const { context, page } = await open(1280, "?genre=techno")
    await page.locator("#mixes-list a", { hasText: "Alpha Night" }).click()
    await page.waitForFunction(
      () => document.querySelector("#mixes-player [data-play]")?.textContent === "Pause",
    )
    await page.evaluate(() => document.querySelector("#mixes-player [data-seek] input")?.blur())
    await page.screenshot({ path: path.join(SHOTS, "built-filter-player-dark-1280.png"), fullPage: true })
    await context.close()
  }
  {
    const { context, page } = await open(390, "?genre=techno")
    await page.locator("#mixes-list li").first().waitFor()
    check((await chipState(page))[1] === "techno*", "?genre= filters on load")
    const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
    check(!wide, "chips wrap, no sideways scroll at 390")
    if (SHOTS) {
      await page.locator("#mixes-list a", { hasText: "Alpha Night" }).click()
      await page.waitForFunction(
        () => document.querySelector("#mixes-player [data-play]")?.textContent === "Pause",
      )
      await page.evaluate(() => document.querySelector("#mixes-player [data-seek] input")?.blur())
      await page.screenshot({ path: path.join(SHOTS, "built-filter-player-dark-390.png"), fullPage: true })
    }
    await context.close()
  }
}

async function checkClickToPlay() {
  const { context, page } = await open(1280)
  await page.locator("#mixes-list li").first().waitFor()
  const audio = (prop) => page.evaluate((name) => document.getElementById("mixes-audio")[name], prop)
  // A click on a row's strip opens that mix, plays, and lands at the clicked share of the duration.
  const strip = page.locator('li[data-slug="alpha-night"] > img')
  const box = await strip.boundingBox()
  await page.mouse.click(box.x + box.width * 0.25, box.y + box.height / 2)
  await page.waitForFunction(() => document.getElementById("mixes-audio").readyState >= 1)
  check((await current(page)) === "alpha-night", "a strip click opens that mix")
  check((await audio("paused")) === false, "a strip click starts playback")
  check(
    Math.abs((await audio("currentTime")) - SECONDS * 0.25) <= 3,
    "a strip click seeks to the clicked share",
  )
  check(
    (await strip.evaluate((el) => getComputedStyle(el).cursor)) === "pointer",
    "the strip shows a pointer cursor",
  )

  // A click on the paused player's bar plays from there; the keyboard only seeks.
  await page.evaluate(() => document.getElementById("mixes-audio").pause())
  const seek = page.locator("#mixes-player [data-seek] input")
  const bar = await seek.boundingBox()
  await page.mouse.click(bar.x + bar.width * 0.6, bar.y + bar.height / 2)
  await page.waitForFunction(() => !document.getElementById("mixes-audio").paused)
  check(
    Math.abs((await audio("currentTime")) - SECONDS * 0.6) <= 3,
    "a bar click plays from the clicked share",
  )
  await page.evaluate(() => document.getElementById("mixes-audio").pause())
  const before = await audio("currentTime")
  await seek.focus()
  await page.keyboard.press("ArrowRight")
  check(
    (await audio("paused")) === true && Math.abs((await audio("currentTime")) - before - 5) <= 1,
    "a key seek on the paused slider does not play",
  )
  await context.close()
}

async function checkSeeking() {
  const { context, page } = await open(1280, "#alpha-night")
  const seek = page.locator("#mixes-player [data-seek] input")
  await seek.waitFor()
  await page.waitForFunction(() => document.getElementById("mixes-audio").readyState >= 1)
  const at = () => page.evaluate(() => document.getElementById("mixes-audio").currentTime)
  // Count native input events and history writes from here on.
  await page.evaluate(() => {
    window.__inputs = 0
    window.__writes = 0
    document
      .querySelector("#mixes-player [data-seek] input")
      .addEventListener("input", () => window.__inputs++)
    const replace = history.replaceState.bind(history)
    history.replaceState = (...args) => {
      window.__writes++
      return replace(...args)
    }
  })

  // Assistive tech (swipe-adjust, voice control) sets the value with no key or pointer event.
  await seek.fill("30")
  check(
    Math.abs((await at()) - 30) <= 1,
    `a value set without key or pointer seeks the audio (got ${await at()})`,
  )

  // Pointer and keyboard cancel the native change: no input event, so nothing seeks twice.
  await page.evaluate(() => (window.__inputs = 0))
  const box = await page.locator("#mixes-player [data-seek]").boundingBox()
  await page.mouse.click(box.x + box.width * 0.25, box.y + box.height / 2)
  await seek.focus()
  await page.keyboard.press("ArrowRight")
  await page.keyboard.press("PageDown")
  check((await page.evaluate(() => window.__inputs)) === 0, "pointer and keyboard fire no native input event")

  // A drag seeks along the way, lands where it ends, and writes the hash once.
  await page.evaluate(() => (window.__writes = 0))
  const y = box.y + box.height / 2
  await page.mouse.move(box.x + box.width * 0.2, y)
  await page.mouse.down()
  for (const share of [0.3, 0.5, 0.7, 0.8]) await page.mouse.move(box.x + box.width * share, y, { steps: 4 })
  await page.mouse.up()
  const end = await at()
  check(Math.abs(end - SECONDS * 0.8) <= 3, `a drag lands where it ends (got ${end})`)
  check((await page.evaluate(() => window.__writes)) <= 2, "a drag does not write the URL on every move")
  check((await page.evaluate(() => location.hash)).startsWith("#alpha-night@"), "the hash follows the drag")
  await context.close()
}

// The hint promises: arrows seek 5 s, Page Up and Down 1 min, Home and End the ends. From mid-mix, clamped,
// paused and playing, with the native range step never applying on top.
async function checkSeekKeys() {
  const { context, page } = await open(1280, "#alpha-night@30")
  const seek = page.locator("#mixes-player [data-seek] input")
  await seek.waitFor()
  await page.waitForFunction(() => document.getElementById("mixes-audio").readyState >= 1)
  const at = () => page.evaluate(() => document.getElementById("mixes-audio").currentTime)
  const press = async (key, expected, label) => {
    await page.keyboard.press(key)
    const got = await at()
    check(Math.abs(got - expected) <= 0.5, `${label}: expected ${expected}, got ${got}`)
  }
  await seek.focus()
  check(Math.abs((await at()) - 30) <= 0.5, "deep link starts mid-mix at 30")
  await press("PageUp", 90, "PageUp seeks +60 s")
  await press("PageDown", 30, "PageDown seeks -60 s")
  await press("PageDown", 0, "PageDown clamps at the start")
  await press("PageUp", 60, "PageUp from the start")
  await press("PageUp", SECONDS, "PageUp clamps at the end")
  await press("ArrowLeft", SECONDS - 5, "ArrowLeft seeks -5 s")
  await press("ArrowRight", SECONDS, "ArrowRight seeks +5 s")
  await press("ArrowDown", SECONDS - 5, "ArrowDown seeks -5 s")
  await press("ArrowUp", SECONDS, "ArrowUp seeks +5 s")
  await press("Home", 0, "Home seeks to the start")
  await press("End", SECONDS, "End seeks to the end")
  // While playing, from mid-mix.
  await press("Home", 0, "Home before playing")
  await press("ArrowRight", 5, "ArrowRight from the start")
  await page.keyboard.press("Space")
  await page.waitForFunction(() => !document.getElementById("mixes-audio").paused)
  const before = await at()
  await page.keyboard.press("PageUp")
  const after = await at()
  check(
    after - before >= 59 && after - before <= 62,
    `PageUp while playing seeks +60 s (${before} -> ${after})`,
  )
  // Page-wide: the same keys from the Play button, a row link and (almost) anywhere.
  await page.keyboard.press("Home")
  await page.keyboard.press("Space")
  // The pause event is queued after paused flips; the button label follows it.
  await page.waitForFunction(() => document.querySelector("#mixes-player [data-play]").textContent === "Play")
  await page.locator("#mixes-player [data-play]").focus()
  await press("Home", 0, "Home from the Play button")
  await press("PageUp", 60, "PageUp from the Play button seeks +60 s")
  await press("ArrowRight", 65, "ArrowRight from the Play button seeks +5 s")
  await page.locator('li[data-slug="alpha-night"] > a').focus()
  await press("PageDown", 5, "PageDown from the row link seeks -60 s")
  await page.locator("#mixes-player [data-copy]").focus()
  await press("ArrowUp", 10, "ArrowUp from the Copy button seeks +5 s")

  // Space on the Play button is the button's own click: exactly one toggle.
  await page.locator("#mixes-player [data-play]").focus()
  await page.evaluate(() => {
    window.__toggles = 0
    const audio = document.getElementById("mixes-audio")
    audio.addEventListener("play", () => window.__toggles++)
    audio.addEventListener("pause", () => window.__toggles++)
  })
  await page.keyboard.press("Space")
  await page.waitForFunction(() => !document.getElementById("mixes-audio").paused)
  await page.waitForTimeout(150)
  check((await page.evaluate(() => window.__toggles)) === 1, "Space on the Play button toggles once")

  // The volume slider and the genre chips keep their keys.
  const volume = page.locator("#mixes-player [data-volume] input")
  await volume.fill("50")
  await volume.focus()
  const t = await at()
  await page.keyboard.press("ArrowLeft")
  check(
    (await volume.inputValue()) === "45" && Math.abs((await at()) - t) < 2,
    "ArrowLeft on the volume slider changes the volume, not the time",
  )
  const chipTime = await at()
  await page.locator("#mixes-genres button").first().focus()
  await page.keyboard.press("PageUp")
  check(Math.abs((await at()) - chipTime) < 2, "keys on a genre chip do not seek")
  await context.close()

  // No mix open: the keys belong to the page. Nothing is cancelled and nothing seeks.
  {
    const { context, page } = await open(1280)
    await page.locator("#mixes-list li").first().waitFor()
    await page.evaluate(() => {
      window.__cancelled = []
      document.addEventListener("keydown", (e) => window.__cancelled.push(e.defaultPrevented), {
        once: false,
      })
    })
    await page.setViewportSize({ width: 1280, height: 300 })
    await page.keyboard.press("PageDown")
    await page.keyboard.press("ArrowDown")
    await page.waitForFunction(() => scrollY > 0).catch(() => {})
    check(
      (await page.evaluate(() => window.__cancelled.every((c) => c === false))) &&
        (await page.evaluate(() => scrollY)) > 0 &&
        !(await page.locator("#mixes-player").isVisible()),
      "with no mix open the keys scroll the page and nothing is cancelled",
    )
    await context.close()
  }
}

async function checkVolume() {
  const { context, page } = await open(1280, "#alpha-night")
  const slider = page.locator("#mixes-player [data-volume] input")
  await slider.waitFor()
  await slider.fill("50")
  check(
    (await page.evaluate(() => document.getElementById("mixes-audio").volume)) === 0.5 &&
      (await slider.getAttribute("aria-valuetext")) === "50 percent",
    "volume slider sets the audio and its value text",
  )
  await page.reload()
  await slider.waitFor()
  check(
    (await slider.inputValue()) === "50" &&
      (await page.evaluate(() => document.getElementById("mixes-audio").volume)) === 0.5,
    "volume persists across a reload",
  )
  check(!(await page.locator("#mixes-player [data-volume]").isHidden()), "volume shows where it can be set")
  await context.close()
  {
    const { context, page } = await open(1280, "#alpha-night", { fixedVolume: true })
    await page.locator("#mixes-player [data-seek]").waitFor()
    check(
      await page.locator("#mixes-player [data-volume]").isHidden(),
      "volume hides where audio.volume is read-only",
    )
    await context.close()
  }
}

async function checkContinuousPlay() {
  const { context, page } = await open(1280)
  await page.locator("#mixes-list li").first().waitFor()
  await page.locator("#mixes-start-list a", { hasText: "Delta Peak" }).click()
  await page.waitForFunction(
    () => document.querySelector("#mixes-player [data-play]")?.textContent === "Pause",
  )
  for (const slug of ["epsilon-warm", "zeta-late", "alpha-night", "beta-hour"]) {
    await ended(page)
    await page.waitForFunction(
      (s) => document.querySelector('#mixes a[aria-current="true"]')?.closest("li")?.dataset.slug === s,
      slug,
    )
    await page.waitForFunction(
      () => document.querySelector("#mixes-player [data-play]")?.textContent === "Pause",
    )
  }
  check((await page.evaluate(() => location.hash)) === "#beta-hour", "the next mix takes the hash")
  await page.waitForFunction(
    () => document.getElementById("mixes-live").textContent === "Playing next: Beta Hour",
  )
  await context.close()

  // Changing the filter during playback changes what comes next.
  {
    const { context, page } = await open(1280)
    await page.locator("#mixes-list li").first().waitFor()
    await page.locator("#mixes-start-list a", { hasText: "Zeta Late" }).click()
    await page.waitForFunction(
      () => document.querySelector("#mixes-player [data-play]")?.textContent === "Pause",
    )
    await page.locator("#mixes-genres button", { hasText: /^deep house$/ }).click()
    await ended(page)
    await page.waitForFunction(
      () =>
        document.querySelector('#mixes a[aria-current="true"]')?.closest("li")?.dataset.slug === "beta-hour",
    )
    await context.close()
  }

  // The order is the visible one: filtered, and the last mix has no successor.
  {
    const { context, page } = await open(1280, "?genre=techno")
    await page.locator("#mixes-list li").first().waitFor()
    await page.locator("#mixes-start-list a", { hasText: "Delta Peak" }).click()
    for (const slug of ["zeta-late", "alpha-night"]) {
      await ended(page)
      await page.waitForFunction(
        (s) => document.querySelector('#mixes a[aria-current="true"]')?.closest("li")?.dataset.slug === s,
        slug,
      )
    }
    await ended(page)
    check((await current(page)) === "alpha-night", "the last visible mix has no successor")
    await context.close()
  }
}

try {
  for (const width of [1280, 390]) {
    const { context, page } = await open(width)
    const rows = page.locator("#mixes-list li")
    await rows.first().waitFor()
    check((await rows.count()) === 4, "four rows render in More recordings")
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
    const seek = page.locator("#mixes-player [data-seek] input")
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
      await page.evaluate(() => document.querySelector("#mixes-player [data-seek] input")?.blur())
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

  await checkClickToPlay()
  await checkSeeking()
  await checkSeekKeys()
  await checkStartHere()
  await checkFilter()
  await checkVolume()
  await checkContinuousPlay()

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
console.log(
  "Mixes check passed: states, keyboard and click seek, deep link, genre filter and URL state, Start here and notes, volume, continuous play, error and no-JS fallbacks, axe.",
)
