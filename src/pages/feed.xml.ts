import { getRssString } from "@astrojs/rss"
import { getFeedPosts } from "../content/blog"
import { copyrightNotice, site } from "../data/site"
import type { APIContext } from "astro"

const XHTML = "http://www.w3.org/1999/xhtml"
const esc = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

export async function GET(context: APIContext) {
  const posts = await getFeedPosts()
  const feedUrl = new URL("/feed.xml", context.site!).href
  const xml = await getRssString({
    title: `${site.name}'s Blog`,
    description: `The latest posts from ${site.name}'s blog.`,
    site: context.site!,
    xmlns: { h: XHTML },
    customData: `<copyright>${copyrightNotice()}</copyright>`,
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: post.data.date,
      link: `/blog/${post.id}`,
      customData: `<h:a href="/blog/${esc(post.id)}/">Read the post</h:a>`,
    })),
  })
  // getRssString has no CSS stylesheet option, so the PI is added here. application/xml, not rss+xml: Chromium shows the latter as text.
  // The explainer is mixed content, which the rss serializer reorders, so it goes in as text.
  const about = `<h:p class="about">This is a web feed. Paste this address into a feed reader to subscribe: <h:code>${esc(feedUrl)}</h:code>. <h:a href="/blog">Read the blog in the browser</h:a></h:p>`
  const styled = xml
    .replace(/^(<\?xml[^?]*\?>)/, '$1<?xml-stylesheet href="/feed.css" type="text/css"?>')
    .replace("<channel>", () => `<channel>${about}`)
  if (!styled.includes("<?xml-stylesheet") || !styled.includes(`<channel>${about}`))
    throw new Error("feed.xml: stylesheet or explainer insertion missed its anchor")
  return new Response(styled, { headers: { "Content-Type": "application/xml; charset=utf-8" } })
}
