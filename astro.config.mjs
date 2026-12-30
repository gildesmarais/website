import { defineConfig, envField } from "astro/config"
import sitemap from "@astrojs/sitemap"
import vercel from "@astrojs/vercel"
import { isIndexable } from "./src/seo.ts"
import markdownNegotiation from "./scripts/markdown-negotiation.mjs"
import { POSTER_ORIGIN_HOST, POSTER_WIDTHS } from "./src/movies/poster.ts"

export default defineConfig({
  env: {
    schema: {
      OMDB_API_KEY: envField.string({
        context: "server",
        access: "secret",
        optional: true,
      }),
    },
  },
  site: "https://gil.desmarais.de",
  integrations: [
    sitemap({
      filter: (page) => isIndexable(new URL(page).pathname),
    }),
    // Patches .vercel/output/config.json, which the adapter (always run first) writes in build:done.
    markdownNegotiation(),
  ],
  // One dark theme as --shiki-dark variables; 05-content.css applies the colour and owns the block fill.
  markdown: { shikiConfig: { themes: { dark: "github-dark-high-contrast" }, defaultColor: false } },
  output: "static",
  adapter: vercel({
    // Posters are proxied via /_vercel/image so visitors never contact the OMDb image host.
    // No imageService: that would also reroute build-time astro:assets images.
    imagesConfig: {
      sizes: [...POSTER_WIDTHS],
      remotePatterns: [{ protocol: "https", hostname: POSTER_ORIGIN_HOST }],
      minimumCacheTTL: 60 * 60 * 24 * 31,
      formats: ["image/webp"],
    },
  }),
  prefetch: { prefetchAll: false, defaultStrategy: "hover" },
  redirects: {
    "/sitemap.xml": "/sitemap-index.xml",
    "/rss.xml": "/feed.xml",
    "/.well-known/llms.txt": "/llms.txt",
    "/posts/watching-movies-alphabetically/": "/blog/watching-movies-alphabetically",
    "/posts/watching-movies-alphabetically-round-2/": "/blog/watching-movies-alphabetically",
    "/posts/watching-movies-alphabetically-round-4/": "/blog/watching-movies-alphabetically",
    "/blog/picking-and-watching-movies-alphabetically": "/blog/watching-movies-alphabetically",
    "/posts/:slug": {
      status: 301,
      destination: "/blog/:slug",
    },
    "/posts/:slug/index.html": {
      status: 301,
      destination: "/blog/:slug",
    },
    "/:year(\\d{4})/:month(\\d{2})/:day(\\d{2})/:slug/": {
      status: 301,
      destination: "/blog/:slug",
    },
    "/:year(\\d{4})/:month(\\d{2})/:day(\\d{2})/:slug.html": {
      status: 301,
      destination: "/blog/:slug",
    },
    "/:year(\\d{4})/:month(\\d{2})/:day(\\d{2})/:slug/index.html": {
      status: 301,
      destination: "/blog/:slug",
    },
    "/feed.json": {
      status: 301,
      destination: "/feed.xml",
    },
    "/blogroll/:path*": {
      status: 301,
      destination: "/",
    },
    "/fleamarket/:path*": {
      status: 301,
      destination: "/",
    },
    "/sets/:path*": {
      status: 301,
      destination: "/",
    },
    "/tag/:path*": {
      status: 301,
      destination: "/blog",
    },
    "/index.html": {
      status: 301,
      destination: "/",
    },
  },
  image: {
    formats: ["avif", "webp", "jpg", "jpeg", "png", "gif"],
    layout: "constrained",
    responsiveStyles: true,
    service: {
      entrypoint: "astro/assets/services/sharp",
      config: {
        loading: "lazy",
        // Post screenshots are already lossy WebP; sharp's default (80, effort 4) re-encodes them larger than the source.
        webp: { quality: 70, effort: 6 },
      },
    },
  },
})
