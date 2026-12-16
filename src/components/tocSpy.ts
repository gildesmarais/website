/** Index of the last heading whose top has reached `line` (viewport px), or -1 before the first. */
export function pickActive(tops: readonly number[], line: number): number {
  let active = -1
  tops.forEach((top, i) => {
    if (top <= line) active = i
  })
  return active
}

/**
 * Marks the TOC link of the heading in view with `aria-current="true"`.
 * Observers only trigger a recompute; positions are read on demand. Without
 * IntersectionObserver or any matching heading, nothing changes.
 */
export function spyToc(toc: HTMLElement): void {
  if (!("IntersectionObserver" in window)) return
  const links = Array.from(toc.querySelectorAll<HTMLAnchorElement>("a[href^='#']"))
  const pairs = links.flatMap((link) => {
    const heading = document.getElementById(decodeURIComponent(link.hash.slice(1)))
    return heading ? [{ link, heading }] : []
  })
  if (pairs.length === 0) return

  const footer = document.querySelector(".site-footer")
  const offset = () => (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) + 1
  let current = -2

  const update = () => {
    // With the footer on screen the reader is in the last section, even if its heading never reaches the line.
    const atEnd = footer ? footer.getBoundingClientRect().top < window.innerHeight : false
    const line = atEnd ? window.innerHeight : offset()
    const next = pickActive(
      pairs.map(({ heading }) => heading.getBoundingClientRect().top),
      line,
    )
    if (next === current) return
    current = next
    pairs.forEach(({ link }, i) => {
      if (i === next) link.setAttribute("aria-current", "true")
      else link.removeAttribute("aria-current")
    })
  }

  // Each heading crosses the line (top inset by the sticky offset) once per direction.
  const io = new IntersectionObserver(update, { rootMargin: `-${Math.ceil(offset())}px 0px 0px 0px` })
  pairs.forEach(({ heading }) => io.observe(heading))
  if (footer) io.observe(footer)
  update()
}
