import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("astro:env/server", () => ({ OMDB_API_KEY: "test-key" }))

import { GET } from "../pages/api/movie/[imdbId]"

const call = (imdbId: string) =>
  GET({ params: { imdbId }, request: new Request("https://example.test/") } as unknown as Parameters<
    typeof GET
  >[0])

describe("GET /api/movie/[imdbId]", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it("caches an upstream miss briefly at the edge", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ Response: "False", Error: "Incorrect IMDb ID." })),
    )
    vi.spyOn(console, "warn").mockImplementation(() => {})
    const res = await call("tt0000001")
    expect(res.status).toBe(404)
    expect(res.headers.get("Cache-Control")).toBe("public, s-maxage=300")
  })

  it("does not cache an upstream failure", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("boom")
      }),
    )
    vi.spyOn(console, "error").mockImplementation(() => {})
    const res = await call("tt0000001")
    expect(res.status).toBe(500)
    expect(res.headers.get("Cache-Control")).toBeNull()
  })
})
