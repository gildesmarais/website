/** Site identity — single source for name, theme chrome, and copyright copy. */
export const site = {
  name: "Gil Desmarais",
  themeColor: "#0e0c0a",
  accentColor: "#ff8800",
  copyrightYear: 2026,
  licenseShort: "CC BY-ND 4.0",
  licenseUrl: "https://creativecommons.org/licenses/by-nd/4.0/",
  licenseName: "Creative Commons Attribution-NoDerivatives 4.0 International License",
} as const

/** Shared skills/doctrine URL on hiring surfaces. */
export const skillsDoctrineUrl = "https://github.com/gildesmarais/dotfiles/tree/master/agents/skills#skills"

/** Absolute og:image URL; the one place the default preview image is named. */
export const ogImageUrl = (origin: URL, image?: string) =>
  new URL(image ?? "/og-default.png", origin).toString()

/** Path of a generated card (src/pages/og/[name].png.ts): a post slug, "resume" or "projects". */
export const ogCardPath = (name: string) => `/og/${name}.png`

/** Absolute square logo URL (Person.image); the one place it is named. */
export const personImageUrl = (origin: URL) => new URL("/android-chrome-512x512.png", origin).toString()

export type Site = typeof site

export interface CorePage {
  title: string
  path: string
  description: string
  /** Plain-text blurb for llms-full and similar extracts. */
  excerpt: string
}

export const corePages = [
  {
    title: "Home",
    path: "/",
    description:
      "I build and run systems that move business numbers. Agents are part of the delivery. Software engineer in Berlin; see the résumé, projects and blog.",
    excerpt:
      "Gil Desmarais is a software engineer who builds and runs systems that move business numbers, with agents as part of how he ships. The homepage states that stance and points to résumé, contact, projects, and the blog.",
  },
  {
    title: "About",
    path: "/about",
    description:
      "Gil's background from early web tinkering and Air Force IT to Business Computer Science, plus his interests and how he works with agents.",
    excerpt:
      "Background and how curiosity, systems thinking, and experience shape how Gil builds. Interests span music and vinyl DJing, film recommendations, open-source tools, and movement. The page covers early web tinkering through vocational training, Air Force IT work, and Business Computer Science. Under How I work, agents sit in the toolchain via written doctrine: skills, rules, and admission gates maintained in the open.",
  },
  {
    title: "Projects",
    path: "/projects",
    description:
      "Maintained open source: html2rss with an MCP server for agents, Rust audio tooling for iOS and WASM, and a Go MCP server for OmniFocus.",
    excerpt:
      "Pragmatic tools built for personal use that may help others. Prefer purposeful tools with small footprints; everything listed is open source, with more on GitHub.",
  },
  {
    title: "Résumé",
    path: "/resume",
    description:
      "Builder and software engineer in Berlin: designs, ships and operates core systems end-to-end, with agents in the loop and ISO 27001/C5 delivered alongside.",
    excerpt:
      "Builder and software engineer in Berlin who designs, ships, and operates core systems end-to-end, with agents as part of the workflow. Executive summary, current and earlier work, capabilities, skills matrix, education, and service history.",
  },
  {
    title: "Movies",
    path: "/movies",
    description: "Alphabetical movie watching project & ratings catalog.",
    excerpt:
      "Personal movie ratings and recommendations. The interactive catalog filters and sorts watched films; a separate ranked recommendations page lists every film Gil recommends, with short notes when present.",
  },
  {
    title: "Blog",
    path: "/blog",
    description: "Engineering notes, systems thinking, and personal essays.",
    excerpt:
      "Engineering notes, systems thinking, and personal essays. Showcase posts surface on the blog index; the full archive lists every published piece. Written content is licensed CC BY-ND 4.0.",
  },
  {
    title: "Contact",
    path: "/contact",
    description: "Reach Gil Desmarais for hands-on software engineering with direct ownership of outcomes.",
    excerpt:
      "Reach Gil for hands-on software engineering with direct ownership of outcomes. A short note works best: what they're building, who's involved, and where Gil could help. Replies within two business days. Professional socials and email are listed on the page.",
  },
] as const satisfies readonly CorePage[]

type CorePageEntry = (typeof corePages)[number]

export function corePage(path: CorePageEntry["path"]): CorePageEntry {
  for (const entry of corePages) {
    if (entry.path === path) return entry
  }
  throw new Error(`Unknown core page path: ${path}`)
}

/** Plain-text copyright for feeds and non-HTML surfaces. */
export function copyrightNotice(): string {
  return `© ${site.copyrightYear} ${site.name}. All content is licensed under ${site.licenseShort}.`
}
