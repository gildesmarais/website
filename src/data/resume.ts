import { z } from "astro/zod"
import { parse } from "yaml"
import resumeSource from "../content/resume.yaml?raw"

/**
 * Shape of src/content/resume.yaml (generated; see AGENTS.md).
 * One top-level map keyed by entry id; `kind` discriminates the entries. Dates are YYYY-MM strings.
 */
const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)

const profile = z
  .object({
    kind: z.literal("profile"),
    headline: z.string(),
    summary: z.array(z.string()).min(1),
    location: z.string(),
    work_mode: z.string(),
    open_to: z.string(),
    focus: z.array(z.string()),
    languages: z.array(z.object({ language: z.string(), level: z.string() }).strict()),
    capabilities: z.array(z.string()),
    education: z.array(
      z
        .object({
          institution: z.string(),
          degree: z.string(),
          start: month,
          end: month,
          thesis_en: z.string().optional(),
        })
        .strict(),
    ),
    service: z.array(
      z
        .object({
          organisation: z.string(),
          start: month,
          end: month,
          summary: z.string(),
          bullets: z.array(z.string()),
        })
        .strict(),
    ),
    certificates: z.array(z.object({ name: z.string() }).strict()),
    open_source: z.array(
      z
        .object({
          name: z.string(),
          note: z.string(),
          since: month,
          as_of: z.string(),
          metrics: z.record(z.string(), z.number().int()),
          links: z.array(z.object({ label: z.string(), url: z.url() }).strict()).optional(),
        })
        .strict(),
    ),
  })
  .strict()

const role = z
  .object({
    kind: z.literal("role"),
    order: z.number().int(),
    current: z.boolean(),
    title: z.string(),
    start: month,
    end: month.nullable(),
    place: z.string(),
    summary: z.string().nullable(),
    joined_as: z.string().nullable(),
    promoted: month.nullable(),
    bullets: z.array(z.string()).optional(),
  })
  .strict()

export const resumeEntrySchema = z.discriminatedUnion("kind", [profile, role])

export type ResumeProfile = z.infer<typeof profile>
export type ResumeRole = z.infer<typeof role>

export type Resume = { profile: ResumeProfile; current: ResumeRole; earlier: ResumeRole[] }

/** Validates an id-keyed entry map and its invariants. The one parse path for the page, data modules and tests. */
export function buildResume(raw: unknown): Resume {
  const entries = Object.values(z.record(z.string(), resumeEntrySchema).parse(raw))
  const profiles = entries.filter((e): e is ResumeProfile => e.kind === "profile")
  if (profiles.length !== 1) throw new Error("resume: expected exactly one profile entry")
  const roles = entries.filter((e): e is ResumeRole => e.kind === "role").sort((a, b) => a.order - b.order)
  const current = roles.filter((r) => r.current)
  if (current.length !== 1) throw new Error("resume: expected exactly one current role")
  const earlier = roles.filter((r) => !r.current)
  if (current[0].end !== null) throw new Error("resume: the current role must not have an end date")
  if (earlier.some((r) => r.end === null)) throw new Error("resume: earlier roles need an end date")
  return { profile: profiles[0], current: current[0], earlier }
}

export function parseResume(source: string): Resume {
  return buildResume(parse(source))
}

const resume = parseResume(resumeSource)

/** Raw metric for an open-source project; throws when the profile stops providing it. */
export function openSourceMetric(project: string, metric: string): number {
  const value = resume.profile.open_source.find((p) => p.name === project)?.metrics[metric]
  if (value === undefined) throw new Error(`resume.yaml: missing metric ${project}.${metric}`)
  return value
}

/** 69369 -> "69k+" (presentation only; the data keeps the raw number). */
export function formatCountPlus(n: number): string {
  return n >= 1000 ? `${Math.floor(n / 1000)}k+` : `${n}+`
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

/** "2022-10" -> "Oct 2022" */
export function formatMonth(ym: string): string {
  const [year, m] = ym.split("-")
  return `${MONTHS[Number(m) - 1]} ${year}`
}

/** Compact range: same year -> "05–07/2022", else "2017–2022". */
export function formatRange(start: string, end: string): string {
  const [sy, sm] = start.split("-")
  const [ey, em] = end.split("-")
  return sy === ey ? `${sm}–${em}/${sy}` : `${sy}–${ey}`
}

/** Presentation only: keeps hyphenated compounds ("remote-first") on one line with U+2011. */
export function protectHyphens(text: string): string {
  return text.replace(/(?<=\p{L})-(?=\p{L})/gu, "\u2011")
}
