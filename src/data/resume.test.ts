import { describe, expect, it } from "vitest"
import { readFileSync } from "node:fs"
import { formatCountPlus, formatMonth, formatRange, openSourceMetric, parseResume } from "./resume"

const source = readFileSync(new URL("../content/resume.yaml", import.meta.url), "utf8")

describe("generated resume data", () => {
  const { profile, roles } = parseResume(source)

  it("has exactly one current role with its bullets", () => {
    const current = roles.filter((r) => r.current)
    expect(current).toHaveLength(1)
    expect(current[0].end).toBeNull()
    expect(current[0].bullets).toHaveLength(7)
  })

  it("keeps earlier roles to one line, without bullets", () => {
    for (const role of roles.filter((r) => !r.current)) {
      expect(role.bullets).toBeUndefined()
      expect(role.end).not.toBeNull()
    }
  })

  it("carries the html2rss metric the projects page presents", () => {
    expect(openSourceMetric("html2rss", "gem_downloads")).toBeGreaterThan(1000)
    expect(profile.summary.some((p) => p.includes("in the open"))).toBe(true)
  })

  it("rejects unknown fields and entry kinds", () => {
    expect(() => parseResume(source.replace("kind: role", "kind: other"))).toThrow()
    expect(() => parseResume(source.replace("  headline:", "  extra: x\n  headline:"))).toThrow()
  })
})

describe("resume presentation helpers", () => {
  it("rounds counts down with a plus", () => {
    expect(formatCountPlus(69369)).toBe("69k+")
    expect(formatCountPlus(126)).toBe("126+")
  })

  it("formats months and ranges", () => {
    expect(formatMonth("2022-10")).toBe("Oct 2022")
    expect(formatRange("2022-05", "2022-07")).toBe("05–07/2022")
    expect(formatRange("2017-09", "2022-02")).toBe("2017–2022")
  })
})
