const NOINDEX_PATHS = new Set(["/contact", "/imprint", "/404", "/mixes"])

function barePath(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) return pathname.slice(0, -1)
  return pathname
}

/** False for contact, imprint, mixes, the 404 page, and movie detail URLs. */
export function isIndexable(pathname: string): boolean {
  const path = barePath(pathname)
  if (NOINDEX_PATHS.has(path)) return false
  if (path.startsWith("/movies/tt")) return false
  return true
}

export function defaultRobots(pathname: string): string {
  return isIndexable(pathname) ? "index, follow" : "noindex, noarchive, follow"
}

/** Markdown twin of a page, served to `Accept: text/markdown`: `/` → `/index.md`, `/blog/x/` → `/blog/x.md`. */
export function markdownPathFor(pathname: string): string {
  const path = barePath(pathname)
  return path === "/" ? "/index.md" : `${path}.md`
}

/** Page a markdown twin stands for (inverse of markdownPathFor); null for anything else, including `/404.md`. */
export function negotiatedPathFor(markdownPath: string): string | null {
  if (!markdownPath.endsWith(".md") || markdownPath === "/404.md") return null
  const path = markdownPath.slice(0, -".md".length)
  return path === "/index" ? "/" : path
}
