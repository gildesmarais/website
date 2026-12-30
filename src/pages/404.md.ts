import type { APIContext } from "astro"
import { generateNotFoundMarkdown } from "../content/llms"

export function GET(context: APIContext) {
  return new Response(generateNotFoundMarkdown({ siteUrl: context.site }), {
    status: 200,
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  })
}
