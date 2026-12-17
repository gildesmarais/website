import { getRssString } from "@astrojs/rss"
import { getFeedPosts } from "../content/blog"
import { copyrightNotice, ogCardPath, site } from "../data/site"
import type { APIContext } from "astro"

const XHTML = "http://www.w3.org/1999/xhtml"
const ATOM = "http://www.w3.org/2005/Atom"
const MEDIA = "http://search.yahoo.com/mrss/"
const esc = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

export async function GET(context: APIContext) {
  const posts = await getFeedPosts()
  const feedUrl = new URL("/feed.xml", context.site!).href
  const title = `${site.name}'s Blog`
  const siteUrl = new URL("/", context.site!).href
  const logo = new URL("/favicon-32x32.png", context.site!).href
  const xml = await getRssString({
    title,
    description: `The latest posts from ${site.name}'s blog.`,
    site: context.site!,
    xmlns: { atom: ATOM, media: MEDIA },
    customData: `<atom:link href="${feedUrl}" rel="self" type="application/rss+xml"/><image><url>${logo}</url><title>${esc(title)}</title><link>${siteUrl}</link><width>32</width><height>32</height></image><copyright>${copyrightNotice()}</copyright>`,
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: post.data.date,
      link: `/blog/${post.id}`,
      customData: `<media:content url="${new URL(ogCardPath(post.id), context.site!).href}" medium="image" type="image/png" width="1200" height="630"/><a xmlns="${XHTML}" href="/blog/${esc(post.id)}/">Read the post</a>`,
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
