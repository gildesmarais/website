import { getRssString } from "@astrojs/rss"
import { getFeedPosts } from "../content/blog"
import { copyrightNotice, site } from "../data/site"
import type { APIContext } from "astro"

const XHTML = "http://www.w3.org/1999/xhtml"
const ATOM = "http://www.w3.org/2005/Atom"
const esc = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

export async function GET(context: APIContext) {
  const posts = await getFeedPosts()
  const feedUrl = new URL("/feed.xml", context.site!).href
  const xml = await getRssString({
    title: `${site.name}'s Blog`,
    description: `The latest posts from ${site.name}'s blog.`,
    site: context.site!,
    xmlns: { atom: ATOM },
    customData: `<atom:link href="${feedUrl}" rel="self" type="application/rss+xml"/><copyright>${copyrightNotice()}</copyright>`,
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: post.data.date,
      link: `/blog/${post.id}`,
      customData: `<a xmlns="${XHTML}" href="/blog/${esc(post.id)}/">Read the post</a>`,
    })),
  })
  // getRssString has no CSS stylesheet option, so the PI is added here. application/xml, not rss+xml: Chromium shows the latter as text.
  // The explainer is mixed content, which the rss serializer reorders, so it goes in as text.
  const about = `<p xmlns="${XHTML}" class="about">This is a web feed. Paste this address into a feed reader to subscribe: <code>${esc(feedUrl)}</code>. <a href="/blog">Read the blog in the browser</a></p>`
  const styled = xml
    .replace(/^(<\?xml[^?]*\?>)/, '$1<?xml-stylesheet href="/feed.css" type="text/css"?>')
    .replace("<channel>", () => `<channel>${about}`)
  if (!styled.includes("<?xml-stylesheet") || !styled.includes(`<channel>${about}`))
    throw new Error("feed.xml: stylesheet or explainer insertion missed its anchor")
  return new Response(styled, { headers: { "Content-Type": "application/xml; charset=utf-8" } })
}
