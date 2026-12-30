import type { APIContext, GetStaticPaths } from "astro"
import { generatePageMarkdowns } from "../content/llms"
import { markdownPathFor } from "../seo"

// One file per negotiated page: /index.md, /about.md, /blog/<id>.md. The build routes Accept: text/markdown here.
export const getStaticPaths = (async () => {
  const pages = await generatePageMarkdowns({ siteUrl: import.meta.env.SITE })
  return pages.map(({ path, markdown }) => ({
    params: { page: markdownPathFor(path).slice(1, -".md".length) },
    props: { markdown },
  }))
}) satisfies GetStaticPaths

export function GET({ props }: APIContext<{ markdown: string }>) {
  return new Response(props.markdown, {
    status: 200,
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  })
}
