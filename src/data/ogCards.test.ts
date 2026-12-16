import { describe, expect, it } from "vitest"
import { readFileSync } from "node:fs"
import { projectsCard, resumeCard, resumeProof } from "./ogCards"
import { parseResume } from "./resume"
import { projects } from "./projects"

const resume = parseResume(readFileSync(new URL("../content/resume.yaml", import.meta.url), "utf8"))

describe("og cards", () => {
  it("backs every résumé proof fact with the current role's bullets", () => {
    const bullets = (resume.current.bullets ?? []).join("\n")
    for (const fact of resumeProof) expect(bullets, fact.label).toContain(fact.source)
  })

  it("keeps card copy free of em-dashes", () => {
    const text = JSON.stringify([resumeCard(resume), projectsCard(projects)])
    expect(text).not.toContain("—")
  })

  it("lists every maintained project with a proof", () => {
    const spec = projectsCard(projects)
    const maintained = projects.filter((p) => p.status === "maintained").map((p) => p.title)
    expect(spec.kind === "projects" && spec.items.map(([n]) => n)).toEqual(maintained)
  })
})
