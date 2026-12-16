import { describe, expect, it } from "vitest"
import { readFileSync } from "node:fs"
import {
  formatCountPlus,
  formatMonth,
  formatRange,
  openSourceMetric,
  parseResume,
  protectHyphens,
} from "./resume"

const source = readFileSync(new URL("../content/resume.yaml", import.meta.url), "utf8")

describe("generated resume data", () => {
  const { profile, current, earlier } = parseResume(source)

  it("has one current role with bullets", () => {
    expect(current.end).toBeNull()
    expect(current.bullets?.length ?? 0).toBeGreaterThan(0)
  })

  it("keeps earlier roles to one line, without bullets", () => {
    expect(earlier.length).toBeGreaterThan(0)
    for (const role of earlier) {
      expect(role.bullets).toBeUndefined()
      expect(role.end).not.toBeNull()
    }
  })

  it("carries the summary phrase the page links to the doctrine", () => {
    expect(profile.summary.some((p) => p.includes("in the open"))).toBe(true)
  })

  it("rejects unknown kinds, fields, months and broken invariants", () => {
    expect(() => parseResume(source.replace("kind: role", "kind: other"))).toThrow(/kind/)
    expect(() => parseResume(source.replace("  headline:", "  extra: x\n  headline:"))).toThrow(
      /extra|Unrecognized/,
    )
    expect(() => parseResume(source.replace("start: 2009-03", "start: 2009-13"))).toThrow(
      /start|regex|invalid/i,
    )
    expect(() => parseResume(source.replace("current: true", "current: false"))).toThrow(
      /exactly one current role/,
    )
    expect(() =>
      parseResume(
        source
          .replace(/^role-2015-11:/m, "profile-2:")
          .replace("kind: role\n  order: 3", "kind: profile\n  order: 3"),
      ),
    ).toThrow()
  })
})

describe("service bullets and project links", () => {
  const { profile } = parseResume(source)

  it("carries service bullets and project links", () => {
    expect(profile.service.every((s) => s.bullets.length > 0)).toBe(true)
    expect(profile.open_source.flatMap((p) => p.links ?? []).length).toBeGreaterThan(0)
  })

  it("rejects unknown fields on service and links", () => {
    expect(() =>
      parseResume(source.replace("    bullets:\n    - Windows", "    extra: x\n    bullets:\n    - Windows")),
    ).toThrow(/extra|Unrecognized/)
    expect(() =>
      parseResume(source.replace("    - label: Source", "    - extra: x\n      label: Source")),
    ).toThrow(/extra|Unrecognized/)
  })
})

describe("openSourceMetric", () => {
  it("sources html2rss web pulls from data, not the legacy image", () => {
    expect(openSourceMetric("html2rss", "docker_pulls_web")).toBeGreaterThan(1000)
    expect(() => openSourceMetric("html2rss", "docker_pulls")).toThrow(/missing metric/)
  })

  it("returns the raw number", () => {
    expect(openSourceMetric("html2rss", "gem_downloads")).toBeGreaterThan(1000)
  })

  it("throws when the profile stops providing a metric", () => {
    expect(() => openSourceMetric("html2rss", "nope")).toThrow(/missing metric html2rss\.nope/)
    expect(() => openSourceMetric("nope", "gem_downloads")).toThrow(/missing metric/)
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

  it("protects hyphenated compounds only", () => {
    expect(protectHyphens("Berlin (remote-first)")).toBe("Berlin (remote\u2011first)")
    expect(protectHyphens("a - b")).toBe("a - b")
  })
})
