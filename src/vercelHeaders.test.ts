import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

type HeaderRule = { source: string; headers: { key: string; value: string }[] }

const rules: HeaderRule[] = JSON.parse(
  readFileSync(new URL("../vercel.json", import.meta.url), "utf8"),
).headers
const catchAll = rules.find((rule) => rule.source === "/(.*)")
const header = (key: string) => catchAll?.headers.find((h) => h.key === key)?.value ?? ""

const FILE_HOST = "https://files.desmarais.de"
// Vercel sources are path-to-regexp; the two CSP sources used here are plain regex fragments.
const matches = (rule: HeaderRule, path: string) => new RegExp(`^${rule.source}$`).test(path)
const cspFor = (path: string) =>
  rules
    .filter((rule) => matches(rule, path))
    .flatMap((rule) => rule.headers.filter((h) => h.key === "Content-Security-Policy"))
    .map((h) => h.value)

describe("vercel.json security headers", () => {
  it("sends a CSP that forbids framing and does not allow the poster origin", () => {
    const csp = cspFor("/")[0]
    expect(csp).toContain("frame-ancestors 'none'")
    expect(csp).not.toContain("m.media-amazon.com")
  })

  it("sends exactly one CSP per path and allows the file host on /mixes only", () => {
    for (const path of ["/", "/about", "/movies/", "/mixes-not", "/blog/x/"]) {
      const csp = cspFor(path)
      expect(csp, path).toHaveLength(1)
      expect(csp[0], path).not.toContain(FILE_HOST)
    }
    for (const path of ["/mixes", "/mixes/"]) {
      const csp = cspFor(path)
      expect(csp, path).toHaveLength(1)
      for (const directive of ["connect-src", "img-src", "media-src"]) {
        expect(csp[0], `${path} ${directive}`).toMatch(new RegExp(`${directive}[^;]*${FILE_HOST}`))
      }
      expect(csp[0]).toContain("frame-ancestors 'none'")
    }
  })

  it("sends the baseline hardening headers on every path", () => {
    for (const key of [
      "X-Content-Type-Options",
      "Referrer-Policy",
      "Permissions-Policy",
      "X-Frame-Options",
      "Strict-Transport-Security",
    ]) {
      expect(header(key), key).not.toBe("")
    }
  })
})
