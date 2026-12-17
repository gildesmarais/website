import type { APIRoute } from "astro"
import { OMDB_API_KEY } from "astro:env/server"
import { subtle } from "crypto"
import { isImdbId, isPosterOk, mapOmdbToPoster, posterImageUrl } from "../../../movies"

export const prerender = false

async function generateETag(data: string): Promise<string> {
  const hashBuffer = await subtle.digest("SHA-1", new TextEncoder().encode(data))
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return `"${hashArray.map((b) => b.toString(16).padStart(2, "0")).join("")}"`
}

const DAY = 86400
const JSON_HEADERS = { "Content-Type": "application/json" }
const ERROR_CACHE = "public, max-age=60, s-maxage=300"
const BAD_INPUT_CACHE = "public, max-age=3600"
const FAILURE_CACHE = "public, max-age=30"

/** A poster URL that OMDb lists but the image host no longer serves would 404 in the browser; treat it as no poster. */
async function posterLives(poster: string): Promise<boolean> {
  const url = posterImageUrl(poster, 300, true)
  if (!url) return false
  try {
    const res = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(2500) })
    return res.ok
  } catch {
    // Unknown (timeout, network): keep the poster; the client falls back on image error.
    return true
  }
}

async function jsonWithEtag(body: unknown, request: Request): Promise<Response> {
  const payload = JSON.stringify(body)
  const etag = await generateETag(payload)
  const headers = { "Cache-Control": `public, max-age=${DAY}`, ETag: etag }
  if (request.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers })
  return new Response(payload, { status: 200, headers: { ...JSON_HEADERS, ...headers } })
}

function errorResponse(status: number, error: string, cache: string): Response {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { ...JSON_HEADERS, "Cache-Control": cache },
  })
}

export const GET: APIRoute = async ({ params, request }) => {
  const imdbId = params.imdbId
  const API_KEY = OMDB_API_KEY

  if (!imdbId) {
    return errorResponse(400, "IMDb ID is required", BAD_INPUT_CACHE)
  }

  if (!isImdbId(imdbId)) {
    return errorResponse(400, "Invalid IMDb ID", BAD_INPUT_CACHE)
  }

  if (!API_KEY) {
    console.error("OMDB_API_KEY is not set in environment variables.")
    return errorResponse(500, "Server configuration error: API key missing", FAILURE_CACHE)
  }

  try {
    const omdbUrl = new URL("https://www.omdbapi.com/")
    omdbUrl.searchParams.set("i", imdbId)
    omdbUrl.searchParams.set("apikey", API_KEY)
    const response = await fetch(omdbUrl)
    const data = await response.json()
    const mapped = mapOmdbToPoster(data)

    if (mapped && "poster" in mapped) {
      const title = mapped.title
      const poster = isPosterOk(mapped) && (await posterLives(mapped.poster)) ? mapped.poster : null
      return jsonWithEtag({ poster, title }, request)
    }

    const reason = mapped ? mapped.error : "Unknown error"
    console.warn(`OMDb API: No poster found for IMDb ID: ${imdbId}. Reason: ${reason}`)
    return errorResponse(404, reason === "Unknown error" ? "No poster found" : reason, ERROR_CACHE)
  } catch (error) {
    console.error(`Error fetching from OMDb API for IMDb ID: ${imdbId}`, error)
    return errorResponse(500, "Failed to fetch movie data", FAILURE_CACHE)
  }
}
