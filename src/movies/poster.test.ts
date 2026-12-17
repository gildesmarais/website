import { describe, expect, it } from "vitest"
import { isImdbId, isPosterOk, mapOmdbToPoster, pickPosterWidth, posterImageUrl } from "./poster"

describe("isImdbId", () => {
  it("accepts tt + digits only", () => {
    expect(isImdbId("tt0111161")).toBe(true)
    expect(isImdbId("tt1")).toBe(true)
    expect(isImdbId("tt0111161&plot=full")).toBe(false)
    expect(isImdbId("TT0111161")).toBe(false)
    expect(isImdbId("")).toBe(false)
  })
})

describe("mapOmdbToPoster", () => {
  it("maps a successful OMDb poster payload", () => {
    expect(
      mapOmdbToPoster({
        Response: "True",
        Poster: "https://example.com/poster.jpg",
        Title: "Inception",
      }),
    ).toEqual({
      poster: "https://example.com/poster.jpg",
      title: "Inception",
    })
  })

  it("returns PosterNone when Response is True but Poster is N/A", () => {
    expect(
      mapOmdbToPoster({
        Response: "True",
        Poster: "N/A",
        Title: "No Art",
      }),
    ).toEqual({ poster: null, title: "No Art" })
  })

  it("returns PosterErr with OMDb Error message", () => {
    expect(
      mapOmdbToPoster({
        Response: "False",
        Error: "Incorrect IMDb ID.",
      }),
    ).toEqual({ error: "Incorrect IMDb ID." })
  })

  it("returns null for unusable payloads", () => {
    expect(mapOmdbToPoster({})).toBeNull()
    expect(mapOmdbToPoster({ Response: "False" })).toBeNull()
  })
})

describe("isPosterOk", () => {
  it("narrows PosterOk vs PosterErr", () => {
    expect(isPosterOk({ poster: "https://x", title: "Y" })).toBe(true)
    expect(isPosterOk({ error: "No poster found" })).toBe(false)
  })
})

describe("posterImageUrl", () => {
  const src = "https://m.media-amazon.com/images/M/abc@._V1_SX300.jpg"

  it("builds a same-origin optimizer URL", () => {
    expect(posterImageUrl(src, 300)).toBe(`/_vercel/image?url=${encodeURIComponent(src)}&w=300&q=75`)
  })

  it("returns the source when direct (dev)", () => {
    expect(posterImageUrl(src, 300, true)).toBe(src)
  })

  it("rejects other hosts, http and garbage", () => {
    expect(posterImageUrl("https://example.com/p.jpg", 300)).toBeNull()
    expect(posterImageUrl("http://m.media-amazon.com/p.jpg", 300)).toBeNull()
    expect(posterImageUrl("not a url", 300)).toBeNull()
  })
})

describe("pickPosterWidth", () => {
  it("snaps up to an allowed width", () => {
    expect(pickPosterWidth(80, 2)).toBe(160)
    expect(pickPosterWidth(120, 2)).toBe(300)
    expect(pickPosterWidth(0, 1)).toBe(160)
    expect(pickPosterWidth(600, 2)).toBe(300)
  })
})
