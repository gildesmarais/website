import type { APIRoute, GetStaticPaths } from "astro"
import { getCollection } from "astro:content"
import { execFileSync } from "node:child_process"
import { join } from "node:path"
import { isRenderableBlogPost } from "../../content/blog"
import { postCard, projectsCard, resumeCard, type OgSpec } from "../../data/ogCards"
import { projects } from "../../data/projects"
import { buildResume } from "../../data/resume"

export const prerender = true

// One card per post, plus /resume and /projects. Names are the file names under /og/.
async function specs(): Promise<Record<string, OgSpec>> {
  const posts = await getCollection("blog", isRenderableBlogPost)
  const entries = await getCollection("resume")
  const resume = buildResume(Object.fromEntries(entries.map((e) => [e.id, e.data])))
  return {
    ...Object.fromEntries(posts.map((p) => [p.id, postCard(p.data.title, p.data.date)])),
    resume: resumeCard(resume),
    projects: projectsCard(projects),
  }
}

// Rendered once for all names by a fresh Node process: fontconfig reads the font directory only when
// libvips first loads, and the build process may have loaded it already.
let rendered: Record<string, string> | undefined
async function render(): Promise<Record<string, string>> {
  rendered ??= JSON.parse(
    execFileSync(process.execPath, [join(process.cwd(), "scripts/gen-og-image.mjs"), "--stdin"], {
      input: JSON.stringify(await specs()),
      cwd: process.cwd(),
      timeout: 120_000,
      maxBuffer: 64 * 1024 * 1024,
    }).toString(),
  )
  return rendered!
}

export const getStaticPaths: GetStaticPaths = async () =>
  Object.keys(await specs()).map((name) => ({ params: { name } }))

export const GET: APIRoute = async ({ params }) => {
  const png = (await render())[params.name!]
  if (!png) return new Response(null, { status: 404 })
  return new Response(Buffer.from(png, "base64"), { headers: { "Content-Type": "image/png" } })
}
