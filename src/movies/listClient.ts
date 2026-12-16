import { focusCard, takeModalOrigin } from "./modalReturn"
import { initPosterLoader } from "./posterLoader"
import {
  MOVIE_PAGE_SIZE,
  buildMoviesPageUrl,
  nextSortOptions,
  pageOfMovies,
  parseUrlParams,
  processMovies,
  type MovieCatalogEntry,
  type SortBy,
} from "./query"

interface MovieCatalogData {
  catalog: MovieCatalogEntry[]
  recommendations: string[]
}

function readCatalog(): MovieCatalogData {
  const el = document.getElementById("movie-catalog")
  if (!el?.textContent) throw new Error("Movie catalog not found")
  return JSON.parse(el.textContent)
}

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id)
  if (!el) throw new Error(`#${id} not found`)
  return el as T
}

/**
 * Sort, filter and paging over the whole catalog. Only one page of cards is in the DOM at a time
 * plus whatever "Show more" appended; the first server-rendered page is adopted when the URL is
 * the default view, so the common load does no rendering at all.
 */
export function initMovieList(): void {
  const grid = document.getElementById("movieGrid")
  if (!grid) return

  const bar = document.querySelector<HTMLElement>(".movie-bar")
  const template = byId<HTMLTemplateElement>("movie-card-template")
  const input = byId<HTMLInputElement>("movieFilter")
  const recToggle = byId<HTMLButtonElement>("recommendationToggle")
  const count = byId("movieResultCount")
  const announcement = byId("movieResultAnnouncement")
  const moreBtn = byId<HTMLButtonElement>("movieMore")
  const empty = byId("movieEmpty")
  const sortBtns = document.querySelectorAll<HTMLButtonElement>("[data-sort]")
  const { catalog, recommendations } = readCatalog()
  const recommendationsSet = new Set(recommendations)

  let state = parseUrlParams(new URL(window.location.href))
  let results: MovieCatalogEntry[] = []
  let shown = 0
  let announceTimer: number | undefined
  let adoptServerPage =
    state.filters.isRecommendation === false &&
    !state.filters.searchQuery &&
    state.sortOptions.sortBy === "default" &&
    state.sortOptions.sortDir === "asc"

  input.value = state.filters.searchQuery || ""

  const makeCard = (movie: MovieCatalogEntry): HTMLElement => {
    const card = (template.content.firstElementChild as HTMLElement).cloneNode(true) as HTMLElement
    const slot = (name: string) => card.querySelector<HTMLElement>(`[data-slot="${name}"]`)!
    card.dataset.imdbId = movie.const
    card.querySelector("a")!.href = `/movies/${movie.const}`
    slot("title").textContent = movie.title
    slot("year").textContent = String(movie.year)
    const rating = slot("rating")
    rating.textContent = String(movie.your_rating)
    rating.setAttribute("value", String(movie.your_rating))
    const img = card.querySelector<HTMLImageElement>("[data-poster-imdb]")!
    img.dataset.posterImdb = movie.const
    img.style.viewTransitionName = `movie-poster-${movie.const}`
    return card
  }

  const syncCount = () => {
    const text = `showing ${shown} of ${results.length}`
    count.textContent = text
    window.clearTimeout(announceTimer)
    announceTimer = window.setTimeout(() => {
      announcement.textContent = text
    }, 250)
    empty.hidden = results.length > 0
    const remaining = results.length - shown
    moreBtn.hidden = remaining === 0
    moreBtn.textContent = `Show more (${Math.min(remaining, MOVIE_PAGE_SIZE)})`
  }

  const appendPage = () => {
    const page = pageOfMovies(results, shown)
    const fragment = document.createDocumentFragment()
    for (const movie of page.items) fragment.append(makeCard(movie))
    const first = fragment.firstElementChild?.querySelector("a")
    grid.append(fragment)
    shown = page.shown
    initPosterLoader(grid)
    syncCount()
    return first
  }

  const syncControls = () => {
    const { filters, sortOptions } = state
    recToggle.setAttribute("aria-pressed", String(filters.isRecommendation))
    for (const btn of sortBtns) {
      const active = btn.dataset.sort === sortOptions.sortBy
      btn.setAttribute("aria-pressed", String(active))
      const dir = btn.querySelector<HTMLElement>("[data-sort-dir]")!
      dir.textContent = active ? (sortOptions.sortDir === "asc" ? " ↑" : " ↓") : ""
      if (active) {
        dir.setAttribute("role", "img")
        dir.setAttribute("aria-label", sortOptions.sortDir === "asc" ? "ascending" : "descending")
      } else {
        dir.removeAttribute("role")
        dir.removeAttribute("aria-label")
      }
    }
  }

  const update = () => {
    results = processMovies(catalog, recommendationsSet, state.filters, state.sortOptions)
    if (adoptServerPage) {
      adoptServerPage = false
      shown = grid.children.length
      syncCount()
    } else {
      grid.replaceChildren()
      shown = 0
      appendPage()
    }
    window.history.replaceState({}, "", buildMoviesPageUrl(state, {}))
    syncControls()
    if (bar?.hidden) {
      bar.hidden = false
      delete document.documentElement.dataset.moviesPending
    }
  }

  recToggle.addEventListener("click", () => {
    state = { ...state, filters: { ...state.filters, isRecommendation: !state.filters.isRecommendation } }
    update()
  })

  for (const btn of sortBtns) {
    btn.addEventListener("click", () => {
      state = { ...state, sortOptions: nextSortOptions(state.sortOptions, btn.dataset.sort as SortBy) }
      update()
    })
  }

  input.addEventListener("input", () => {
    state = { ...state, filters: { ...state.filters, searchQuery: input.value || undefined } }
    update()
  })

  moreBtn.addEventListener("click", () => {
    const first = appendPage()
    // The button hides after the last page; keep keyboard focus in the list.
    if (moreBtn.hidden) first?.focus()
  })

  // Returning from a film's detail route: hand focus back to its card, paging in until it exists.
  const restoreFocus = () => {
    const id = takeModalOrigin()
    if (!id) return
    const index = results.findIndex((m) => m.const === id)
    if (index < 0) return
    while (shown <= index) appendPage()
    focusCard(id, grid)
  }

  update()
  restoreFocus()
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) restoreFocus()
  })
}
