import { describe, expect, it } from "vitest"
import { ACCEPT_MARKDOWN_RE, assertOwnedMarkdown, patchConfig } from "./markdown-negotiation.mjs"

// Shaped like the @astrojs/vercel output: headers and redirects, then the error and filesystem phases.
const adapterConfig = () => ({
  version: 3,
  routes: [
    { src: "^/_astro(?:/(.*))$", headers: { "cache-control": "immutable" }, continue: true },
    { src: "^/rss\\.xml$", headers: { Location: "/feed.xml" }, status: 301 },
    { handle: "error" },
    { status: 404, src: "^(?!/api).*$", dest: "/404.html" },
    { handle: "filesystem" },
    { src: "^/_image/?$", dest: "_render" },
    { src: "^/.*$", dest: "/404.html", status: 404 },
  ],
})
const files = ["/404.md", "/about.md", "/blog/a.b.md", "/index.md"]
const firstHandle = (routes) => routes.findIndex((route) => route.handle)
const matches = (route, path) => new RegExp(route.src).test(path)

describe("ACCEPT_MARKDOWN_RE", () => {
  // Vercel tests has.value.re as an unanchored search, as RegExp#test does.
  const accept = new RegExp(ACCEPT_MARKDOWN_RE)
  it.each([
    "text/markdown",
    "TEXT/Markdown",
    "text/markdown;q=0.5",
    "text/markdown; charset=utf-8",
    "text/html, text/markdown;q=0.9",
    "text/markdown;q=0.01",
    "text/markdown;q=1",
  ])("accepts %s", (header) => expect(accept.test(header)).toBe(true))
  it.each([
    "text/html",
    "text/markdown;q=0, text/html",
    "text/markdown;q=0.0",
    "text/markdown ; Q = 0.000",
    "text/html, text/markdown;charset=utf-8;q=0",
    "text/markdownx",
    "application/text/markdown",
  ])("refuses %s", (header) => expect(accept.test(header)).toBe(false))
})

describe("assertOwnedMarkdown", () => {
  const dir = new URL("file:///build/dist/client/")
  const at = (...files) => files.map((file) => new URL(`.${file}`, dir))
  const assets = new Map([
    ["/[...page].md", at("/index.md", "/blog/a.b.md")],
    ["/404.md", at("/404.md")],
  ])

  it("passes when every scanned file came from a markdown endpoint", () => {
    expect(() => assertOwnedMarkdown(["/404.md", "/blog/a.b.md", "/index.md"], assets, dir)).not.toThrow()
  })

  it("fails on a .md file no markdown endpoint emitted", () => {
    expect(() => assertOwnedMarkdown(["/index.md", "/stray.md"], assets, dir)).toThrow(
      /\/stray\.md not emitted/,
    )
  })

  it("fails when a markdown route has no build output", () => {
    expect(() => assertOwnedMarkdown(["/index.md"], new Map([["/404.md", at("/404.md")]]), dir)).toThrow(
      /\[\.\.\.page\]\.md/,
    )
  })
})

describe("patchConfig", () => {
  const { routes, overrides } = patchConfig(adapterConfig(), files)

  it("prepends Vary: Accept for every negotiated page and nothing else", () => {
    expect(routes[0]).toMatchObject({ headers: { Vary: "Accept" }, continue: true })
    for (const path of ["/", "/about", "/about/", "/blog/a.b", "/blog/a.b/"])
      expect(matches(routes[0], path), path).toBe(true)
    for (const path of ["/movies", "/blog/axb", "/about/x"])
      expect(matches(routes[0], path), path).toBe(false)
  })

  it("sends Accept: text/markdown to each twin before any handle", () => {
    const twins = routes.filter((route) => route.has && route.status === undefined)
    expect(twins.map((route) => route.dest)).toEqual(["/about.md", "/blog/a.b.md", "/index.md"])
    expect(routes.indexOf(twins.at(-1))).toBeLessThan(firstHandle(routes))
    expect(twins.find((route) => route.dest === "/index.md").src).toBe("^/$")
    expect(twins[0].has[0]).toMatchObject({ type: "header", key: "accept" })
    const accept = new RegExp(twins[0].has[0].value.re)
    expect(accept.test("text/markdown")).toBe(true)
    expect(accept.test("text/html, text/markdown;q=0.9")).toBe(true)
    expect(accept.test("text/html")).toBe(false)
  })

  it("marks directly requested twins noindex, ahead of the twin routes", () => {
    const noindex = routes.find((route) => route.headers?.["X-Robots-Tag"] === "noindex")
    expect(noindex).toMatchObject({ continue: true })
    expect(routes.indexOf(noindex)).toBeLessThan(routes.findIndex((route) => route.dest === "/about.md"))
    for (const path of ["/about.md", "/blog/a.b.md", "/404.md", "/index.md"])
      expect(matches(noindex, path), path).toBe(true)
    for (const path of ["/", "/about", "/blog/a.b", "/.md"]) expect(matches(noindex, path), path).toBe(false)
  })

  it("answers unknown paths with /404.md right after the filesystem handle, behind a Vary route", () => {
    const filesystem = routes.findIndex((route) => route.handle === "filesystem")
    expect(routes[filesystem + 1]).toEqual({ src: "^/.*$", headers: { Vary: "Accept" }, continue: true })
    expect(routes[filesystem + 2]).toMatchObject({ dest: "/404.md", status: 404 })
    expect(routes[filesystem + 2].has).toBeDefined()
    expect(matches(routes[filesystem + 2], "/no-such-page")).toBe(true)
    expect(matches(routes[filesystem + 2], "/_image")).toBe(false)
    expect(routes.slice(filesystem + 3)).toEqual(adapterConfig().routes.slice(5))
  })

  it("serves every markdown file as text/markdown", () => {
    for (const file of ["index.md", "about.md", "blog/a.b.md", "404.md", "llms.txt", "llms-full.txt"]) {
      expect(overrides[file], file).toEqual({ contentType: "text/markdown; charset=utf-8" })
    }
  })

  it("throws without the filesystem handle, /index.md or /404.md", () => {
    const config = adapterConfig()
    config.routes = config.routes.filter((route) => route.handle !== "filesystem")
    expect(() => patchConfig(config, files)).toThrow(/filesystem/)
    expect(() => patchConfig(adapterConfig(), ["/404.md", "/about.md"])).toThrow(/index\.md/)
    expect(() => patchConfig(adapterConfig(), ["/index.md"])).toThrow(/404\.md/)
  })
})
