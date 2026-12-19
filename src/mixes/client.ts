import {
  INDEX_URL,
  buildHash,
  fileUrl,
  formatClock,
  kindLabel,
  parseHash,
  parseIndex,
  spokenTime,
  type Mix,
} from "./catalog"

const SEEK_STEP = 5
const SEEK_PAGE = 60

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
 * bar is a range input over the moodbar image. Remote text only ever reaches the DOM as textContent.
 */
export function initMixes(): void {
  if (!document.getElementById("mixes-status")) return
  const status = byId("mixes-status")
  const live = byId("mixes-live")
  const list = byId<HTMLUListElement>("mixes-list")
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
  const seek = part<HTMLInputElement>(player, "input")
  const audio = new Audio()
  audio.preload = "metadata"

  let mixes: Mix[] = []
  let current: Mix | null = null
  let pendingSeek: number | null = null
  let copiedTimer = 0

  const announce = (text: string) => {
    live.textContent = text
  }

  const duration = () =>
    Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : (current?.duration ?? 0)

  const rowOf = (slug: string) => list.querySelector<HTMLLIElement>(`li[data-slug="${CSS.escape(slug)}"]`)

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

  function writeHash() {
    if (current) history.replaceState(null, "", buildHash(current.slug, audio.currentTime))
  }

  function seekTo(seconds: number) {
    const total = duration()
    audio.currentTime = Math.min(Math.max(0, seconds), total > 0 ? total : seconds)
    render()
    renderState()
    writeHash()
  }

  function load(mix: Mix) {
    errorEl.hidden = true
    audio.src = fileUrl(mix.file)
    audio.load()
    errorLink.href = fileUrl(mix.file)
    announce(`Loading: ${mix.title}`)
  }

  function select(mix: Mix, options: { play: boolean; seconds?: number }) {
    const row = rowOf(mix.slug)
    if (!row) return
    const same = current?.slug === mix.slug
    if (!same) {
      audio.pause()
      for (const link of list.querySelectorAll("a[aria-current]")) link.removeAttribute("aria-current")
      row.querySelector("a")?.setAttribute("aria-current", "true")
      current = mix
      row.append(player)
      player.hidden = false
      player.setAttribute("aria-label", `Player: ${mix.title}`)
      image.hidden = true
      if (mix.moodbar) image.src = fileUrl(mix.moodbar)
      else image.removeAttribute("src")
      pendingSeek = null
      load(mix)
    }
    if (options.seconds !== undefined) {
      pendingSeek = options.seconds
      if (audio.readyState >= 1) audio.currentTime = options.seconds
    }
    render()
    renderState()
    if (options.play) void audio.play().catch(() => renderState())
    row.scrollIntoView({ block: "nearest" })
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
    // Moving the player drops focus from a control inside it; give it back to the slider.
    const hadFocus = player.contains(document.activeElement)
    select(mix, { play, seconds: link.seconds })
    if (hadFocus) seek.focus()
  }

  function renderList() {
    list.replaceChildren(
      ...mixes.map((mix) => {
        const row = document.createElement("li")
        row.className = "row"
        row.dataset.slug = mix.slug
        const link = document.createElement("a")
        link.href = buildHash(mix.slug)
        link.textContent = mix.title
        const meta = document.createElement("small")
        const time = document.createElement("time")
        time.dateTime = mix.date
        time.textContent = mix.date
        meta.append(time)
        const kind = kindLabel(mix.tags)
        const bits = [kind, mix.genres?.join(", "), mix.duration ? formatClock(mix.duration) : ""].filter(
          Boolean,
        )
        if (bits.length > 0) meta.append(` · ${bits.join(" · ")}`)
        row.append(link, meta)
        return row
      }),
    )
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
    renderList()
    list.hidden = false
    applyHash(false)
  }

  list.addEventListener("click", (event) => {
    const link = (event.target as Element).closest("a")
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
    const slug = parseHash(new URL(link.href).hash)?.slug
    const mix = mixes.find((m) => m.slug === slug)
    if (!mix) return
    event.preventDefault()
    if (current?.slug === mix.slug) toggle()
    else select(mix, { play: true, seconds: 0 })
    history.replaceState(null, "", buildHash(mix.slug))
  })

  window.addEventListener("hashchange", () => applyHash(false))

  retry.addEventListener("click", () => void loadIndex())
  errorRetry.addEventListener("click", () => {
    if (!current) return
    load(current)
    void audio.play().catch(() => renderState())
  })
  playBtn.addEventListener("click", toggle)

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
      seekTo(Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)) * total)
  }
  seek.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return
    event.preventDefault()
    seek.focus()
    seek.setPointerCapture(event.pointerId)
    seekFromPointer(event)
  })
  seek.addEventListener("pointermove", (event) => {
    if (seek.hasPointerCapture(event.pointerId)) seekFromPointer(event)
  })
  seek.addEventListener("keydown", (event) => {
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
    if (!action || event.altKey || event.ctrlKey || event.metaKey) return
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
    if (current) announce(`Playing: ${current.title}`)
    if ("mediaSession" in navigator && current) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: current.title, artist: "Gil Desmarais" })
    }
  })
  audio.addEventListener("pause", () => {
    renderState()
    writeHash()
  })
  audio.addEventListener("seeked", () => {
    renderState()
    writeHash()
  })
  audio.addEventListener("error", () => {
    errorEl.hidden = false
    renderState()
    announce("This recording didn't load.")
  })

  if ("mediaSession" in navigator) {
    navigator.mediaSession.setActionHandler("play", () => void audio.play())
    navigator.mediaSession.setActionHandler("pause", () => audio.pause())
    navigator.mediaSession.setActionHandler("seekbackward", () => seekTo(audio.currentTime - SEEK_STEP))
    navigator.mediaSession.setActionHandler("seekforward", () => seekTo(audio.currentTime + SEEK_STEP))
    navigator.mediaSession.setActionHandler("seekto", (details) => seekTo(details.seekTime ?? 0))
  }

  void loadIndex()
}
