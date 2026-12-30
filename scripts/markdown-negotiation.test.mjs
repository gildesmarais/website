import { describe, expect, it } from "vitest"
import { patchConfig } from "./markdown-negotiation.mjs"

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
