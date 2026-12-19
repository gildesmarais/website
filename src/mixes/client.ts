import {
  INDEX_URL,
  buildHash,
  fileUrl,
  formatClock,
  kindLabel,
  parseHash,
  parseIndex,
  spokenTime,
  startHere,
  type Mix,
} from "./catalog"

const SEEK_STEP = 5
const SEEK_PAGE = 60
const VOLUME_KEY = "mixes-volume"

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id)
  if (!el) throw new Error(`#${id} not found`)
  return el as T
}

function part<T extends HTMLElement>(root: ParentNode, selector: string): T {
  const el = root.querySelector<T>(selector)
  if (!el) throw new Error(`${selector} not found`)
  return el
}

/**
 * The /mixes page: reads index.json from the file host, renders the rows, and owns the one player.
 * The player is a single element moved into the selected row; audio is a native <audio> and the seek
 * bar is a range input over the moodbar image. The genre filter lives in ?genre=, the selection in
 * #slug@seconds. Rows are "Start here" (featured, shown once) then the rest; playback follows that order. Remote text only ever reaches the DOM as textContent.
 */
export function initMixes(): void {
  if (!document.getElementById("mixes-status")) return
  const status = byId("mixes-status")
  const live = byId("mixes-live")
  const list = byId<HTMLUListElement>("mixes-list")
  const startBlock = byId("mixes-start")
  const startList = byId<HTMLUListElement>("mixes-start-list")
  const moreHeading = byId("mixes-more-h")
  const bar = byId("mixes-genres")
  const retry = byId<HTMLButtonElement>("mixes-retry")
  const hint = byId("mixes-hint")
  const count = byId("mixes-count")
  const player = byId<HTMLTemplateElement>("mixes-player-template").content.firstElementChild as HTMLElement

  const playBtn = part<HTMLButtonElement>(player, "[data-play]")
  const timeEl = part(player, "[data-time]")
  const copyBtn = part<HTMLButtonElement>(player, "[data-copy]")
  const errorEl = part(player, "[data-error]")
  const errorRetry = part<HTMLButtonElement>(errorEl, "button")
  const errorLink = part<HTMLAnchorElement>(errorEl, "a")
  const image = part<HTMLImageElement>(player, "img")
  const unplayed = part(player, "[data-unplayed]")
  const head = part(player, "[data-head]")
  const seek = part<HTMLInputElement>(player, "[data-seek] input")
  const volumeEl = part(player, "[data-volume]")
  const volume = part<HTMLInputElement>(volumeEl, "input")
  const audio = byId<HTMLAudioElement>("mixes-audio")

  let mixes: Mix[] = []
  let genre: string | null = null
  let advanced = false
  let dragging = false
  let current: Mix | null = null
  let pendingSeek: number | null = null
  let pendingFraction: number | null = null
  let copiedTimer = 0

  const announce = (text: string) => {
    live.textContent = text
  }

  const duration = () =>
    Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : (current?.duration ?? 0)

  const rowOf = (slug: string) =>
    document.querySelector<HTMLLIElement>(`#mixes li[data-slug="${CSS.escape(slug)}"]`)

  const hasGenre = (mix: Mix, name: string) => mix.genres?.includes(name) ?? false

  /** Visible rows in play order. The playing mix stays visible even when the filter excludes it. */
  function visible(): { start: Mix[]; rest: Mix[] } {
    const picks = startHere(mixes)
    const match = (mix: Mix) => genre === null || hasGenre(mix, genre) || mix.slug === current?.slug
    return {
      start: picks.filter(match),
      rest: mixes.filter((mix) => !picks.includes(mix) && match(mix)),
    }
  }

  function nextMix(): Mix | undefined {
    const { start, rest } = visible()
    const order = [...start, ...rest]
    return order[order.findIndex((mix) => mix.slug === current?.slug) + 1]
  }

  function writeGenre() {
    const params = new URLSearchParams(location.search)
    if (genre) params.set("genre", genre)
    else params.delete("genre")
    const query = params.toString()
    replaceUrl(`${location.pathname}${query ? `?${query}` : ""}${location.hash}`)
  }

  function setVolume(percent: number) {
    audio.volume = percent / 100
    volume.value = String(percent)
    volume.setAttribute("aria-valuetext", `${percent} percent`)
  }

  function initVolume() {
    // iOS keeps audio.volume read-only (hardware keys rule), so the slider would do nothing there.
    audio.volume = 0.5
    const readOnly = audio.volume !== 0.5
    audio.volume = 1
    if (readOnly) {
      volumeEl.hidden = true
      return
    }
    let stored: number | null = null
    try {
      const raw = localStorage.getItem(VOLUME_KEY)
      stored = raw === null ? null : Number(raw)
    } catch {
      // Storage can be blocked; the slider then just starts at full.
    }
    setVolume(stored !== null && Number.isFinite(stored) ? Math.min(100, Math.max(0, stored)) : 100)
  }

  function render(keepValueText = false) {
    const total = duration()
    const at = Math.min(audio.currentTime, total || audio.currentTime)
    const share = total > 0 ? Math.min(100, (at / total) * 100) : 0
    head.style.left = `${share}%`
    unplayed.style.left = `${share}%`
    seek.max = String(Math.floor(total))
    seek.value = String(Math.floor(at))
    timeEl.textContent = `${formatClock(at)} / ${formatClock(total)}`
    // A focused slider re-announces every value text change, so playback ticks leave it alone.
    if (!keepValueText || document.activeElement !== seek)
      seek.setAttribute("aria-valuetext", spokenTime(at, total))
  }

  function renderState() {
    playBtn.textContent = audio.paused ? "Play" : "Pause"
    copyBtn.textContent = `Copy link at ${formatClock(audio.currentTime)}`
  }

  // Safari throws SecurityError after about 100 replaceState calls in 30 s, so an unchanged hash is never
  // rewritten and a failure is harmless: the address bar just lags.
  function replaceUrl(url: string) {
    if (url.startsWith("#") && location.hash === url) return
    try {
      history.replaceState(null, "", url)
    } catch {
      // Rate-limited by the browser.
    }
  }

  function writeHash() {
    if (current) replaceUrl(buildHash(current.slug, audio.currentTime))
  }

  function seekTo(seconds: number, write = true) {
    const total = duration()
    audio.currentTime = Math.min(Math.max(0, seconds), total > 0 ? total : seconds)
    render()
    renderState()
    if (write) writeHash()
  }

  function load(mix: Mix) {
    errorEl.hidden = true
    audio.src = fileUrl(mix.file)
    audio.load()
    errorLink.href = fileUrl(mix.file)
    announce(`Loading: ${mix.title}`)
  }

  function select(
    mix: Mix,
    options: { play: boolean; seconds?: number; fraction?: number },
    onBlocked?: () => void,
  ) {
    const same = current?.slug === mix.slug
    if (!same) {
      audio.pause()
      current = mix
      renderRows()
      player.hidden = false
      player.setAttribute("aria-label", `Player: ${mix.title}`)
      image.hidden = true
      if (mix.moodbar) image.src = fileUrl(mix.moodbar)
      else image.removeAttribute("src")
      pendingSeek = null
      pendingFraction = null
      load(mix)
    }
    if (options.seconds !== undefined) {
      pendingSeek = options.seconds
      if (audio.readyState >= 1) audio.currentTime = options.seconds
    }
    if (options.fraction !== undefined) {
      // A strip click: the share of the strip is a share of the duration, which may only be known after metadata.
      const total = duration()
      if (total > 0) {
        pendingSeek = options.fraction * total
        if (audio.readyState >= 1) audio.currentTime = pendingSeek
      } else pendingFraction = options.fraction
    }
    render()
    renderState()
    if (options.play)
      void audio.play().catch((error: unknown) => {
        // Autoplay refused; an AbortError only means a newer load took over.
        if (error instanceof DOMException && error.name === "NotAllowedError") onBlocked?.()
        renderState()
      })
    rowOf(mix.slug)?.scrollIntoView({ block: "nearest" })
  }

  function toggle() {
    if (!current) return
    if (audio.paused) void audio.play().catch(() => renderState())
    else audio.pause()
  }

  function applyHash(play: boolean) {
    const link = parseHash(location.hash)
    const mix = link && mixes.find((m) => m.slug === link.slug)
    if (!mix) return
    // A shared link never lands on nothing: a slug outside the active filter clears the filter.
    if (genre !== null && !hasGenre(mix, genre)) setGenre(null, false)
    // Moving the player drops focus from a control inside it; give it back to the slider.
    const hadFocus = player.contains(document.activeElement)
    select(mix, { play, seconds: link.seconds })
    if (hadFocus) seek.focus()
  }

  function rowFor(mix: Mix): HTMLLIElement {
    const row = document.createElement("li")
    row.className = "row"
    row.dataset.slug = mix.slug
    const link = document.createElement("a")
    link.href = buildHash(mix.slug)
    link.textContent = mix.title
    if (mix.slug === current?.slug) link.setAttribute("aria-current", "true")
    const meta = document.createElement("small")
    const time = document.createElement("time")
    time.dateTime = mix.date
    time.textContent = mix.date
    meta.append(time)
    const kind = kindLabel(mix.tags)
    const bits = [kind, mix.genres?.join(", "), mix.duration ? formatClock(mix.duration) : ""].filter(Boolean)
    if (bits.length > 0) meta.append(` · ${bits.join(" · ")}`)
    row.append(link, meta)
    if (mix.note) {
      const note = document.createElement("p")
      note.textContent = mix.note
      row.append(note)
    }
    // A decorative strip of the mix's energy; the playing row hides it, since the seek bar is the same picture.
    if (mix.moodbar) {
      const strip = document.createElement("img")
      strip.alt = ""
      strip.width = 1200
      strip.height = 96
      strip.loading = "lazy"
      strip.addEventListener("error", () => strip.remove())
      strip.src = fileUrl(mix.moodbar)
      row.append(strip)
    }
    if (mix.slug === current?.slug) row.append(player)
    return row
  }

  function renderRows() {
    const focused = document.activeElement
    const focusSlug =
      focused instanceof HTMLAnchorElement
        ? (focused.closest<HTMLElement>("li[data-slug]")?.dataset.slug ?? null)
        : null
    const { start, rest } = visible()
    startList.replaceChildren(...start.map(rowFor))
    list.replaceChildren(...rest.map(rowFor))
    startBlock.hidden = start.length === 0
    moreHeading.textContent = start.length > 0 ? "More recordings" : "Recordings"
    moreHeading.hidden = false
    list.hidden = false
    if (focusSlug) rowOf(focusSlug)?.querySelector("a")?.focus()
    const shown = start.length + rest.length
    count.textContent =
      genre === null
        ? `${mixes.length} recordings, newest first`
        : `${shown} of ${mixes.length} recordings, ${genre}`
    for (const chip of bar.querySelectorAll("button"))
      chip.setAttribute("aria-pressed", String((chip.dataset.genre ?? null) === genre))
    return shown
  }

  function setGenre(next: string | null, announceResult = true) {
    genre = next
    writeGenre()
    const shown = renderRows()
    if (announceResult)
      announce(genre === null ? `All ${mixes.length} recordings` : `${shown} recordings: ${genre}`)
  }

  /** Chips: genres present, by count then name. No bar when no mix has genres. */
  function renderChips() {
    const counts = new Map<string, number>()
    for (const mix of mixes)
      for (const name of mix.genres ?? []) counts.set(name, (counts.get(name) ?? 0) + 1)
    const names = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([name]) => name)
    if (names.length === 0) return
    for (const name of [null, ...names]) {
      const chip = document.createElement("button")
      chip.type = "button"
      chip.textContent = name ?? "all"
      if (name !== null) chip.dataset.genre = name
      bar.append(chip)
    }
    bar.hidden = false
    const asked = new URLSearchParams(location.search).get("genre")
    genre = asked !== null && counts.has(asked) ? asked : null
  }

  async function loadIndex() {
    retry.hidden = true
    hint.hidden = true
    status.hidden = false
    status.setAttribute("role", "status")
    status.textContent = "Loading recordings"
    try {
      const response = await fetch(INDEX_URL, { cache: "no-cache" })
      if (!response.ok) throw new Error(`index.json answered ${response.status}`)
      mixes = parseIndex(await response.json())
    } catch {
      status.setAttribute("role", "alert")
      status.textContent = "Can't reach the file host, so the list didn't load."
      hint.hidden = false
      retry.hidden = false
      count.textContent = "list unavailable"
      return
    }
    count.textContent = `${mixes.length} recordings, newest first`
    if (mixes.length === 0) {
      status.textContent = "No recordings yet."
      return
    }
    status.hidden = true
    renderChips()
    renderRows()
    applyHash(false)
  }

  bar.addEventListener("click", (event) => {
    const chip = (event.target as Element).closest("button")
    if (!chip) return
    const name = chip.dataset.genre ?? null
    setGenre(name === genre ? null : name)
  })

  const onRowClick = (event: MouseEvent) => {
    const target = event.target as Element
    // The strip is decorative for assistive tech (keyboard users have the row link), but a click on it
    // opens the row's mix at the clicked share of its width and plays.
    if (target instanceof HTMLImageElement && event.button === 0) {
      const slug = target.closest<HTMLElement>("li[data-slug]")?.dataset.slug
      const mix = mixes.find((m) => m.slug === slug)
      const rect = target.getBoundingClientRect()
      if (!mix || rect.width <= 0) return
      const fraction = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
      select(mix, { play: true, fraction })
      replaceUrl(buildHash(mix.slug, audio.currentTime))
      return
    }
    const link = target.closest("a")
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
    const slug = parseHash(new URL(link.href).hash)?.slug
    const mix = mixes.find((m) => m.slug === slug)
    if (!mix) return
    event.preventDefault()
    if (current?.slug === mix.slug) toggle()
    else select(mix, { play: true, seconds: 0 })
    replaceUrl(buildHash(mix.slug))
  }
  startList.addEventListener("click", onRowClick)
  list.addEventListener("click", onRowClick)

  window.addEventListener("hashchange", () => applyHash(false))

  retry.addEventListener("click", () => void loadIndex())
  errorRetry.addEventListener("click", () => {
    if (!current) return
    load(current)
    void audio.play().catch(() => renderState())
  })
  playBtn.addEventListener("click", toggle)
  volume.addEventListener("input", () => {
    const percent = Number(volume.value)
    setVolume(percent)
    try {
      localStorage.setItem(VOLUME_KEY, String(percent))
    } catch {
      // Not remembered; the slider still works for this visit.
    }
  })

  copyBtn.addEventListener("click", async () => {
    if (!current) return
    writeHash()
    const url = `${location.origin}${location.pathname}${buildHash(current.slug, audio.currentTime)}`
    let label = "Copied"
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      label = "Link is in the address bar"
    }
    copyBtn.textContent = label
    announce(label)
    window.clearTimeout(copiedTimer)
    copiedTimer = window.setTimeout(renderState, 2000)
  })

  // Native range inputs map x to value with the thumb width inset, so a click lands off the drawn playhead.
  // The bar computes the share from its own rect instead; the input stays for keyboard and ARIA.
  const seekFromPointer = (event: PointerEvent) => {
    const rect = seek.getBoundingClientRect()
    const total = duration()
    if (rect.width > 0 && total > 0)
      seekTo(Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)) * total, false)
  }
  seek.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return
    event.preventDefault()
    seek.focus()
    dragging = true
    seek.setPointerCapture(event.pointerId)
    seekFromPointer(event)
  })
  seek.addEventListener("pointermove", (event) => {
    if (seek.hasPointerCapture(event.pointerId)) seekFromPointer(event)
  })
  // Pointer and keyboard handle their own events and cancel the native change, so this input event only
  // comes from assistive tech (swipe-adjust, voice control), which sets the value without either.
  seek.addEventListener("input", () => seekTo(Number(seek.value)))
  for (const type of ["pointerup", "pointercancel"] as const)
    seek.addEventListener(type, () => {
      dragging = false
      writeHash()
      // A click or drag on the bar plays from there once the pointer is released; the keyboard never auto-plays.
      if (type === "pointerup" && audio.paused) toggle()
    })
  // Player keys work wherever focus is while a mix is open, so the Play button or a row link needs no detour
  // to the slider. Fields, the genre chips and any modified key keep their own behaviour, and a key is only
  // cancelled when handled, so the page still scrolls with no mix open. Space on a button is left to its click.
  document.addEventListener("keydown", (event) => {
    if (!current || event.defaultPrevented) return
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const target = event.target instanceof Element ? event.target : null
    if (target?.closest("input, textarea, select, [contenteditable], #mixes-genres") && target !== seek)
      return
    if (event.key === " " && target?.closest("button")) return
    const keys: Record<string, () => void> = {
      " ": toggle,
      ArrowLeft: () => seekTo(audio.currentTime - SEEK_STEP),
      ArrowRight: () => seekTo(audio.currentTime + SEEK_STEP),
      ArrowDown: () => seekTo(audio.currentTime - SEEK_STEP),
      ArrowUp: () => seekTo(audio.currentTime + SEEK_STEP),
      PageDown: () => seekTo(audio.currentTime - SEEK_PAGE),
      PageUp: () => seekTo(audio.currentTime + SEEK_PAGE),
      Home: () => seekTo(0),
      End: () => seekTo(duration()),
    }
    const action = keys[event.key]
    if (!action) return
    event.preventDefault()
    action()
  })
  seek.addEventListener("blur", () => render())

  image.addEventListener("load", () => {
    image.hidden = false
  })
  image.addEventListener("error", () => {
    image.hidden = true
  })

  audio.addEventListener("loadedmetadata", () => {
    if (pendingFraction !== null && Number.isFinite(audio.duration)) {
      pendingSeek = pendingFraction * audio.duration
      pendingFraction = null
    }
    if (pendingSeek !== null) {
      audio.currentTime = pendingSeek
      pendingSeek = null
    }
    render()
  })
  audio.addEventListener("timeupdate", () => render(true))
  audio.addEventListener("durationchange", () => render(true))
  audio.addEventListener("play", () => {
    renderState()
    if (current) announce(`${advanced ? "Playing next" : "Playing"}: ${current.title}`)
    advanced = false
    if ("mediaSession" in navigator && current) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: current.title, artist: "Gil Desmarais" })
    }
  })
  audio.addEventListener("pause", () => {
    renderState()
    writeHash()
  })
  // Continuous play, always on: the next visible mix starts from the top; after the last one it stops.
  function playNext() {
    const next = nextMix()
    if (!next) return
    advanced = true
    select(next, { play: true, seconds: 0 }, () => {
      advanced = false
    })
    replaceUrl(buildHash(next.slug))
  }
  audio.addEventListener("ended", playNext)
  audio.addEventListener("seeked", () => {
    renderState()
    if (!dragging) writeHash()
  })
  audio.addEventListener("error", () => {
    errorEl.hidden = false
    renderState()
    announce("This recording didn't load.")
  })

  if ("mediaSession" in navigator) {
    navigator.mediaSession.setActionHandler("play", () => void audio.play())
    navigator.mediaSession.setActionHandler("pause", () => audio.pause())
    navigator.mediaSession.setActionHandler("nexttrack", playNext)
    navigator.mediaSession.setActionHandler("seekbackward", () => seekTo(audio.currentTime - SEEK_STEP))
    navigator.mediaSession.setActionHandler("seekforward", () => seekTo(audio.currentTime + SEEK_STEP))
    navigator.mediaSession.setActionHandler("seekto", (details) => seekTo(details.seekTime ?? 0))
  }

  initVolume()
  void loadIndex()
}
