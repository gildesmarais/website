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
    expect(res.headers.get("Cache-Control")).toBe("public, max-age=60, s-maxage=300")
  })

  it("answers a known title without a poster as 200 with poster null", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ Response: "True", Title: "No Art", Poster: "N/A" })),
    )
    const res = await call("tt0000002")
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ poster: null, title: "No Art" })
    expect(res.headers.get("Cache-Control")).toBe("public, max-age=86400")
  })

  it("treats a poster URL the image host no longer serves as no poster", async () => {
    const poster = "https://m.media-amazon.com/images/M/dead.jpg"
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) =>
        init?.method === "HEAD"
          ? new Response(null, { status: 404 })
          : Response.json({ Response: "True", Title: "Dead", Poster: poster }),
      ),
    )
    const res = await call("tt0063024")
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ poster: null, title: "Dead" })
  })

  it("serves a live poster URL", async () => {
    const poster = "https://m.media-amazon.com/images/M/live.jpg"
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) =>
        init?.method === "HEAD"
          ? new Response(null, { status: 200 })
          : Response.json({ Response: "True", Title: "Live", Poster: poster }),
      ),
    )
    const res = await call("tt0000003")
    expect(await res.json()).toEqual({ poster, title: "Live" })
  })

  it("rejects bad input with an explicit cache policy", async () => {
    const res = await call("nope")
    expect(res.status).toBe(400)
    expect(res.headers.get("Cache-Control")).toBe("public, max-age=3600")
  })

  it("caches an upstream failure only briefly", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("boom")
      }),
    )
    vi.spyOn(console, "error").mockImplementation(() => {})
    const res = await call("tt0000001")
    expect(res.status).toBe(500)
    expect(res.headers.get("Cache-Control")).toBe("public, max-age=30")
  })
})
