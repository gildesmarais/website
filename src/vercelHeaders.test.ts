import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

type HeaderRule = { source: string; headers: { key: string; value: string }[] }

const rules: HeaderRule[] = JSON.parse(
  readFileSync(new URL("../vercel.json", import.meta.url), "utf8"),
).headers
const catchAll = rules.find((rule) => rule.source === "/(.*)")
const header = (key: string) => catchAll?.headers.find((h) => h.key === key)?.value ?? ""

describe("vercel.json security headers", () => {
  it("sends a CSP that forbids framing and does not allow the poster origin", () => {
    const csp = header("Content-Security-Policy")
    expect(csp).toContain("frame-ancestors 'none'")
    expect(csp).not.toContain("m.media-amazon.com")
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
