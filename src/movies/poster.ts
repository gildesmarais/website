export type PosterOk = { poster: string; title: string }
/** A known title with no usable poster: a normal answer, not an error. */
export type PosterNone = { poster: null; title: string }
export type PosterErr = { error: string }
export type PosterResponse = PosterOk | PosterNone | PosterErr

export type OmdbPosterPayload = {
  Response?: string
  Poster?: string
  Title?: string
  Error?: string
}

/** IMDb title ids (`tt` + digits) as stored in movies.json `const`. */
export function isImdbId(value: string): boolean {
  return /^tt\d+$/.test(value)
}

/**
 * Maps an OMDb JSON payload to a typed poster response.
 * A known title without a poster maps to PosterNone (served as 200).
 * Returns null when the payload is unusable (missing/empty fields).
 * Caller treats null and PosterErr as not-found (404).
 */
export function mapOmdbToPoster(data: OmdbPosterPayload): PosterResponse | null {
  if (data.Response === "True") {
    if (data.Poster && data.Poster !== "N/A") {
      return {
        poster: data.Poster,
        title: data.Title || "",
      }
    }
    return { poster: null, title: data.Title || "" }
  }

  if (data.Error) {
    return { error: data.Error }
  }

  return null
}

export function isPosterOk(data: PosterResponse): data is PosterOk {
  return "poster" in data && typeof data.poster === "string"
}

export function isPosterNone(data: PosterResponse): data is PosterNone {
  return "poster" in data && data.poster === null
}

/** Only host the OMDb poster URLs live on; mirrored in astro.config `imagesConfig.remotePatterns`. */
export const POSTER_ORIGIN_HOST = "m.media-amazon.com"

/** Widths the Vercel optimizer accepts (astro.config `imagesConfig.sizes`); OMDb sources are 300px wide. */
export const POSTER_WIDTHS = [160, 300] as const

export const POSTER_QUALITY = 75

/** Smallest allowed width covering `cssPx` at `dpr`; falls back to the largest. */
export function pickPosterWidth(cssPx: number, dpr = 1): number {
  const needed = cssPx * dpr
  return POSTER_WIDTHS.find((w) => w >= needed) ?? POSTER_WIDTHS[POSTER_WIDTHS.length - 1]
}

/**
 * Same-origin URL for a poster so browsers never contact the image host.
 * Production goes through Vercel's optimizer; `direct` (dev, which has no
 * `/_vercel/image`) returns the source. Returns null for hosts outside
 * the allow-list so callers show the missing-poster placeholder.
 */
export function posterImageUrl(source: string, width: number, direct = false): string | null {
  let url: URL
  try {
    url = new URL(source)
  } catch {
    return null
  }
  if (url.protocol !== "https:" || url.hostname !== POSTER_ORIGIN_HOST) return null
  if (direct) return url.href
  return `/_vercel/image?url=${encodeURIComponent(url.href)}&w=${width}&q=${POSTER_QUALITY}`
}
