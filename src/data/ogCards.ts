import { formatCountPlus, openSourceMetric, type Resume } from "./resume"
import type { Project } from "./projects"

/** Card specs for scripts/gen-og-image.mjs, which owns layout. Copy and numbers come from site data. */

export type OgSpec =
  | { kind: "post"; title: string; date: string; name?: string }
  | {
      kind: "resume"
      headline: string
      facts: [string, string][]
      availability: string
    }
  | { kind: "projects"; title: string; items: [string, string][] }

/**
 * Résumé proof facts: label, detail, and the text that must appear in the current role's bullets, so a
 * fact that leaves the résumé fails its test instead of staying on the card.
 */
export const resumeProof = [
  { label: "Rails", detail: "6.0 to 8.1 restore", source: "Rails 6.0 to 8.1" },
  { label: "CI", detail: "wall-clock time cut 33%", source: "Cut CI wall-clock time by 33%" },
  { label: "ISO 27001", detail: "audit, Jan 2023", source: "ISO 27001 certification audit (Jan 2023)" },
] as const

/** Proof line per maintained project; html2rss derives from the published metric. */
const projectProof: Record<string, () => string> = {
  html2rss: () => `${formatCountPlus(openSourceMetric("html2rss", "gem_downloads"))} gem downloads`,
  "moodbar-rs": () => "Rust, iOS, Android, WASM",
  "omnifocus-mcp": () => "Go MCP server, runs locally",
}

/** `name` (the post id) only labels the error when the title does not fit the card. */
export const postCard = (title: string, date: Date, name?: string): OgSpec => ({
  kind: "post",
  title,
  name,
  date: new Date(date).toISOString().split("T")[0]!,
})

export function resumeCard({ profile }: Resume): OgSpec {
  return {
    kind: "resume",
    // The headline continues after an em-dash clause; the card keeps the plain first part.
    headline: profile.headline.split(" — ")[0]!,
    facts: resumeProof.map((f) => [f.label, f.detail]),
    availability: `Open to ${profile.open_to.split(" as ")[0]}`,
  }
}

export function projectsCard(projects: readonly Project[]): OgSpec {
  return {
    kind: "projects",
    title: "Projects",
    items: projects
      .filter((p) => p.status === "maintained" && p.id in projectProof)
      .map((p) => [p.title, projectProof[p.id]!()]),
  }
}
