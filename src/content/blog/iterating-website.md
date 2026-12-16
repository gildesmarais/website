---
title: "Iterating the Website"
description: "I moved this site from Jekyll to Astro in October 2025. The feed URL, the old posts and GoatCounter analytics stayed; pages are components now."
date: 2025-10-12
tags: ["astro", "jekyll", "website"]
---

I moved this website from Jekyll to Astro. The rewrite landed in October 2025.

## Jekyll

Small changes meant digging through templates or writing another Liquid helper. The site had grown seven Jekyll plugins, from the feed and sitemap to a lazy-loading one, plus a Gemfile that needed Ruby and a Sass compiler to build anything.

## Astro

Pages are components now, written in TypeScript instead of Liquid. The blog list, for example, is one `BlogPostRow.astro` that I reuse wherever posts show up. The posts live in a content collection, and the build is a plain `npm` run.

## Kept

- The RSS feed keeps its `/feed.xml` URL, and old `/posts/...` links redirect to `/blog/...`.
- The archive of older posts.
- [Goatcounter](https://www.goatcounter.com/) for analytics, same as before.

Curious how the site looked before? [This post](/blog/recent-changes-on-my-website/) describes the switch to Jekyll.
