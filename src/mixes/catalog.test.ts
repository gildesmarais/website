import { describe, expect, it } from "vitest"
import {
  buildHash,
  fileUrl,
  formatClock,
  kindLabel,
  parseHash,
  parseIndex,
  spokenTime,
  startHere,
} from "./catalog"

const entry = (over: Record<string, unknown> = {}) => ({
  slug: "alpha-night",
  file: "alpha night [live].opus",
  title: "Alpha Night",
  date: "2024-03-01",
  tags: ["vinyl"],
  moodbar: "alpha night [live].moodbar.svg",
  duration: 3730,
  ...over,
})

describe("parseIndex", () => {
  it("sorts newest first and keeps optional fields optional", () => {
    const mixes = parseIndex([
      entry({ slug: "old", date: "2020-01-01", moodbar: undefined, duration: undefined }),
      entry({ slug: "new", date: "2024-01-01" }),
    ])
    expect(mixes.map((m) => m.slug)).toEqual(["new", "old"])
    expect(mixes[1]).toMatchObject({ moodbar: undefined, duration: undefined })
  })

  it("drops malformed entries, duplicate slugs and slugs that break the deep link", () => {
    const mixes = parseIndex([
      entry(),
      entry({ title: "" }),
      entry({ slug: "b", date: "March" }),
      entry({ slug: "has@at" }),
      entry({ slug: "alpha-night", title: "Duplicate" }),
      null,
      "x",
    ])
    expect(mixes.map((m) => m.slug)).toEqual(["alpha-night"])
  })

  it("keeps only known tags and tolerates a missing list", () => {
    expect(parseIndex([entry({ tags: ["jam", "bogus", "vinyl"] })])[0].tags).toEqual(["vinyl", "jam"])
    expect(parseIndex([entry({ tags: undefined })])[0].tags).toEqual([])
  })

  it("keeps valid genres and drops the field, not the entry, when they are invalid", () => {
    expect(parseIndex([entry({ genres: ["deep house", "drum & bass"] })])[0].genres).toEqual([
      "deep house",
      "drum & bass",
    ])
    for (const genres of [undefined, [], "techno", ["Techno"], ["techno", 3], [""], ["x".repeat(40)]]) {
      const mixes = parseIndex([entry({ genres })])
      expect(mixes).toHaveLength(1)
      expect(mixes[0].genres).toBeUndefined()
    }
  })

  it("keeps featured as true or an integer rank >= 1 and drops anything else, not the entry", () => {
    for (const featured of [true, 1, 7]) expect(parseIndex([entry({ featured })])[0].featured).toBe(featured)
    for (const featured of [false, 0, -1, 1.5, "1", null, undefined, Number.NaN]) {
      const mixes = parseIndex([entry({ featured })])
      expect(mixes).toHaveLength(1)
      expect(mixes[0].featured).toBeUndefined()
    }
  })

  it("trims notes and drops the field, not the entry, when a note is empty, long, multi-line or not text", () => {
    expect(parseIndex([entry({ note: "  Start with this one.  " })])[0].note).toBe("Start with this one.")
    expect(parseIndex([entry({ note: "x".repeat(140) })])[0].note).toHaveLength(140)
    for (const note of [undefined, "", "   ", "x".repeat(141), "two\nlines", "two\r\nlines", 5, ["a"]]) {
      const mixes = parseIndex([entry({ note })])
      expect(mixes).toHaveLength(1)
      expect(mixes[0].note).toBeUndefined()
    }
  })

  it("rejects a document that is not an array", () => {
    expect(() => parseIndex({ mixes: [] })).toThrow()
  })
})

describe("startHere", () => {
  const pick = (over: Record<string, unknown>) => entry({ title: String(over.slug), ...over })

  it("takes featured mixes only, by rank with true last, ties newest first, at most three", () => {
    const mixes = parseIndex([
      pick({ slug: "plain", date: "2024-09-01" }),
      pick({ slug: "flag-new", date: "2024-08-01", featured: true }),
      pick({ slug: "two", date: "2020-01-01", featured: 2 }),
      pick({ slug: "one", date: "2019-01-01", featured: 1 }),
      pick({ slug: "two-newer", date: "2021-01-01", featured: 2 }),
    ])
    expect(startHere(mixes).map((m) => m.slug)).toEqual(["one", "two-newer", "two"])
    expect(startHere(mixes.filter((m) => m.slug !== "one")).map((m) => m.slug)).toEqual([
      "two-newer",
      "two",
      "flag-new",
    ])
    expect(startHere(mixes.filter((m) => m.featured === undefined))).toEqual([])
  })
})

describe("formatting", () => {
  it("formats clocks with and without hours", () => {
    expect(formatClock(0)).toBe("0:00")
    expect(formatClock(83)).toBe("1:23")
    expect(formatClock(3730)).toBe("1:02:10")
    expect(formatClock(Number.NaN)).toBe("0:00")
  })

  it("speaks positions for the slider", () => {
    expect(spokenTime(1420, 3730)).toBe("23 minutes 40 seconds of 1 hour 2 minutes")
    expect(spokenTime(0, 3730)).toBe("0 seconds of 1 hour 2 minutes")
    expect(spokenTime(61, 0)).toBe("1 minute 1 second")
  })

  it("names kinds in words and percent-encodes file names", () => {
    expect(kindLabel(["vinyl", "jam"])).toBe("vinyl set, jam session")
    expect(kindLabel([])).toBe("")
    expect(fileUrl("a b [1].opus")).toBe("https://files.desmarais.de/a%20b%20%5B1%5D.opus")
  })
})

describe("deep links", () => {
  it("round-trips #slug and #slug@seconds", () => {
    expect(parseHash("#alpha-night")).toEqual({ slug: "alpha-night", seconds: undefined })
    expect(parseHash("#alpha-night@754")).toEqual({ slug: "alpha-night", seconds: 754 })
    expect(parseHash("")).toBeNull()
    expect(parseHash("#a@b")).toBeNull()
    expect(buildHash("alpha-night", 754.9)).toBe("#alpha-night@754")
    expect(buildHash("alpha-night", 0)).toBe("#alpha-night")
    expect(parseHash(buildHash("ä b/c", 5))).toEqual({ slug: "ä b/c", seconds: 5 })
  })
})
