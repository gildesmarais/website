export type MoviesModalReturn = {
  fromList: boolean
  href: string
}

const DEFAULT_RETURN: MoviesModalReturn = { fromList: false, href: "/movies/" }

/**
 * Resolve where the movie detail modal should return when closing without history.back.
 * Same-origin /movies and /movies/recommendations count as list referrers.
 */
export function resolveMoviesModalReturn(referrer: string, pageOrigin: string): MoviesModalReturn {
  if (!referrer) return DEFAULT_RETURN

  try {
    const refUrl = new URL(referrer)
    if (refUrl.origin !== pageOrigin) return DEFAULT_RETURN

    const path = refUrl.pathname.replace(/\/$/, "") || "/"
    if (path === "/movies") {
      return { fromList: true, href: "/movies/" }
    }
    if (path === "/movies/recommendations") {
      return { fromList: true, href: "/movies/recommendations" }
    }
  } catch {
    return DEFAULT_RETURN
  }

  return DEFAULT_RETURN
}

const ORIGIN_KEY = "movies:modal-origin"

/** The detail route records which film it opened for, so the list can hand focus back on return. */
export function rememberModalOrigin(imdbId: string): void {
  try {
    sessionStorage.setItem(ORIGIN_KEY, imdbId)
  } catch {
    // Storage can be blocked; focus return is an enhancement.
  }
}

/** Reads and clears the remembered film id. */
export function takeModalOrigin(): string | null {
  try {
    const id = sessionStorage.getItem(ORIGIN_KEY)
    sessionStorage.removeItem(ORIGIN_KEY)
    return id
  } catch {
    return null
  }
}

/** Focuses the card's own link (never the aria-hidden poster link) and scrolls it into view. */
export function focusCard(imdbId: string, root: ParentNode = document): boolean {
  const link = root.querySelector<HTMLElement>(`[data-imdb-id="${CSS.escape(imdbId)}"] a:not([tabindex])`)
  if (!link) return false
  link.focus()
  link.scrollIntoView({ block: "center" })
  return true
}
