export type SocialCategory = "professional" | "personal"

export type Social = {
  name: string
  url: string
  rel: string
  category: SocialCategory
}

const socialList = [
  {
    name: "GitHub",
    url: "https://github.com/gildesmarais/",
    rel: "me",
    category: "professional",
  },
  {
    name: "LinkedIn",
    url: "https://www.linkedin.com/in/gildesmarais/",
    rel: "me",
    category: "professional",
  },
  {
    name: "X",
    url: "https://x.com/gldsmrs",
    rel: "me",
    category: "professional",
  },
  {
    name: "Soundcloud",
    url: "https://soundcloud.com/gildesmarais",
    rel: "me",
    category: "personal",
  },
] as const satisfies readonly Social[]

export const socials: readonly Social[] = [...socialList].sort((a, b) => a.name.localeCompare(b.name))

export const professionalSocials = socials.filter((s) => s.category === "professional")
export const allSocials = socials

/** Canonical GitHub profile URL from the socials catalog. */
export const githubProfileUrl = socials.find((s) => s.name === "GitHub")!.url

/** X handle (e.g. "@gldsmrs") derived from the X profile URL; owner of twitter:site/creator. */
export const xHandle = `@${new URL(socials.find((s) => s.name === "X")!.url).pathname.replaceAll("/", "")}`
