import { isPosterNone, isPosterOk, pickPosterWidth, posterImageUrl, type PosterResponse } from "./poster"

const inFlight = new Map<string, Promise<void>>()

function applyMissing(img: HTMLImageElement) {
  img.src = "/poster-missing.svg"
  img.alt = "No poster available"
}

function applyPoster(img: HTMLImageElement, result: { src: string; alt: string } | "error") {
  if (result === "error") {
    img.src = "/poster-error.svg"
    img.alt = "Error loading poster"
    return
  }
  img.addEventListener(
    "error",
    () => {
      img.src = "/poster-error.svg"
      img.alt = "Error loading poster"
    },
    { once: true },
  )
  img.src = result.src
  img.alt = result.alt
}

/** Fetches once per id and applies the result to every img carrying that id when it lands. */
async function fetchPoster(imdbId: string): Promise<void> {
  const targets = () => document.querySelectorAll<HTMLImageElement>(`img[data-poster-imdb="${imdbId}"]`)
  try {
    const response = await fetch(`/api/movie/${imdbId}`)
    const data = (await response.json()) as PosterResponse

    if (response.ok && isPosterOk(data)) {
      for (const img of targets()) {
        const src = posterImageUrl(
          data.poster,
          pickPosterWidth(img.clientWidth, window.devicePixelRatio),
          import.meta.env.DEV,
        )
        if (src) applyPoster(img, { src, alt: `${data.title} Poster` })
        else applyMissing(img)
      }
      return
    }
    if (response.ok && isPosterNone(data)) {
      for (const img of targets()) applyMissing(img)
      return
    }
    const reason = "error" in data ? data.error : "Unusable poster URL"
    console.warn(`No poster found for IMDb ID: ${imdbId}. Reason: ${reason}`)
    for (const img of targets()) applyMissing(img)
  } catch (error) {
    console.error(`Error fetching poster for IMDb ID: ${imdbId}`, error)
    for (const img of targets()) applyPoster(img, "error")
  }
}

function loadPoster(imdbId: string): Promise<void> {
  const existing = inFlight.get(imdbId)
  if (existing) return existing

  const promise = fetchPoster(imdbId).finally(() => {
    inFlight.delete(imdbId)
  })
  inFlight.set(imdbId, promise)
  return promise
}

export function initPosterLoader(root: ParentNode = document): void {
  // Bound posters are skipped so the list can call this again after appending a page.
  const posters = root.querySelectorAll<HTMLImageElement>("[data-poster-imdb]:not([data-poster-bound])")
  if (posters.length === 0) return

  const observer = new IntersectionObserver((entries, obs) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return
      const img = entry.target as HTMLImageElement
      const imdbId = img.dataset.posterImdb
      if (imdbId) loadPoster(imdbId)
      obs.unobserve(entry.target)
    })
  })

  posters.forEach((poster) => {
    poster.dataset.posterBound = ""
    observer.observe(poster)
  })
}
