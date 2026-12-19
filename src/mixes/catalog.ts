/**
 * The recordings live on a separate file host, owned outside this repo; the page reads its index.json at
 * runtime. This module is the one reader of that contract. index.json is an array of:
 *   slug      stable kebab-case id, the deep-link key (#slug@seconds); never contains "@"
 *   file      audio file name on the host (percent-encoded by fileUrl)
 *   title     display title
 *   date      YYYY-MM-DD
 *   tags      subset of "vinyl" | "digital" | "jam" (may be empty)
 *   genres    optional array of short lowercase names, e.g. ["techno"], ["deep house"], ["drum & bass"];
 *             anything else drops the field, not the entry
 *   featured  optional, `true` or an integer >= 1 (rank, 1 first); anything else drops the field, not the entry.
 *             The page shows at most 3 in "Start here", ranks first (`true` after numbers), ties newest first
 *   note      optional one-line plain text, trimmed, 1-140 characters, no line breaks; shown under the title;
 *             anything else drops the field, not the entry
 *   moodbar   optional SVG file name (ember-coloured waveform, 1200x96 viewBox)
 *   duration  optional seconds
 * The host must send Access-Control-Allow-Origin for the site origin on index.json; audio and SVG need no CORS.
 */
export const FILE_HOST = "https://files.desmarais.de"
export const INDEX_URL = `${FILE_HOST}/index.json`

const TAGS = ["vinyl", "digital", "jam"] as const
export type MixTag = (typeof TAGS)[number]

export interface Mix {
  slug: string
  file: string
  title: string
  date: string
  tags: MixTag[]
  genres?: string[]
  /** Rank in "Start here": 1 first; `true` ranks after every number. */
  featured?: true | number
  /** One line of plain text, 1-140 characters. */
  note?: string
  moodbar?: string
  /** Seconds, written by bin/mixes-moodbar. */
  duration?: number
}

const KIND_WORDS: Record<MixTag, string> = { vinyl: "vinyl set", digital: "digital set", jam: "jam session" }

const isText = (value: unknown): value is string => typeof value === "string" && value.length > 0

const GENRE = /^[a-z0-9][a-z0-9 &+'-]{0,31}$/

const readGenres = (value: unknown): string[] | undefined =>
  Array.isArray(value) && value.length > 0 && value.every((g) => typeof g === "string" && GENRE.test(g))
    ? value
    : undefined

const NOTE_MAX = 140
export const START_HERE_MAX = 3

const readFeatured = (value: unknown): true | number | undefined =>
  value === true || (typeof value === "number" && Number.isInteger(value) && value >= 1) ? value : undefined

const readNote = (value: unknown): string | undefined => {
  if (typeof value !== "string") return undefined
  const note = value.trim()
  return note.length > 0 && note.length <= NOTE_MAX && !/[\r\n\u2028\u2029]/.test(note) ? note : undefined
}

/** The "Start here" picks among `mixes`: featured only, rank order (`true` last), ties keep the given (newest first) order, at most three. */
export function startHere(mixes: Mix[]): Mix[] {
  const rank = (mix: Mix) => (mix.featured === true ? Infinity : (mix.featured ?? NaN))
  return mixes
    .filter((mix) => mix.featured !== undefined)
    .sort((a, b) => (rank(a) === rank(b) ? 0 : rank(a) < rank(b) ? -1 : 1))
    .slice(0, START_HERE_MAX)
}

/**
 * The one reader of index.json (schema above). Entries without a slug, file, title or
 * ISO date are dropped; a non-array document is an error. Newest first.
 */
export function parseIndex(data: unknown): Mix[] {
  if (!Array.isArray(data)) throw new Error("index.json is not an array")
  const mixes: Mix[] = []
  for (const raw of data) {
    if (typeof raw !== "object" || raw === null) continue
    const entry = raw as Record<string, unknown>
    const { slug, file, title, date, moodbar, duration } = entry
    if (
      !isText(slug) ||
      !isText(file) ||
      !isText(title) ||
      !isText(date) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date)
    )
      continue
    if (slug.includes("@") || mixes.some((mix) => mix.slug === slug)) continue
    mixes.push({
      slug,
      file,
      title,
      date,
      tags: Array.isArray(entry.tags) ? TAGS.filter((tag) => (entry.tags as unknown[]).includes(tag)) : [],
      genres: readGenres(entry.genres),
      featured: readFeatured(entry.featured),
      note: readNote(entry.note),
      moodbar: isText(moodbar) ? moodbar : undefined,
      duration: typeof duration === "number" && duration > 0 ? duration : undefined,
    })
  }
  return mixes.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
}

/** Names carry brackets and spaces, so every segment is percent-encoded. */
export function fileUrl(name: string): string {
  return `${FILE_HOST}/${encodeURIComponent(name)}`
}

export function kindLabel(tags: MixTag[]): string {
  return tags.map((tag) => KIND_WORDS[tag]).join(", ")
}

/** 83 -> "1:23", 3730 -> "1:02:10". */
export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pad = (n: number) => String(n).padStart(2, "0")
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}

/** "1 hour 2 minutes 10 seconds"; coarse drops the seconds from anything over a minute. */
function spoken(seconds: number, coarse = false): string {
  const total = Math.max(0, Math.floor(seconds))
  const unit = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`
  const parts: string[] = []
  if (total >= 3600) parts.push(unit(Math.floor(total / 3600), "hour"))
  if (total % 3600 >= 60) parts.push(unit(Math.floor((total % 3600) / 60), "minute"))
  if (total % 60 > 0 && !(coarse && total >= 60)) parts.push(unit(total % 60, "second"))
  return parts.length > 0 ? parts.join(" ") : unit(0, "second")
}

/** Slider value text: "23 minutes 40 seconds of 1 hour 2 minutes". */
export function spokenTime(position: number, total: number): string {
  return total > 0 ? `${spoken(position)} of ${spoken(total, true)}` : spoken(position)
}

export interface MixLink {
  slug: string
  seconds?: number
}

/** "#slug" or "#slug@754". Anything else is not ours. */
export function parseHash(hash: string): MixLink | null {
  const match = /^#([^@]+)(?:@(\d+))?$/.exec(hash)
  if (!match) return null
  let slug: string
  try {
    slug = decodeURIComponent(match[1])
  } catch {
    return null
  }
  return { slug, seconds: match[2] === undefined ? undefined : Number(match[2]) }
}

export function buildHash(slug: string, seconds = 0): string {
  const whole = Math.floor(seconds)
  return `#${encodeURIComponent(slug)}${whole > 0 ? `@${whole}` : ""}`
}
