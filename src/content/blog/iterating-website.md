---
title: "Iterating the Website"
description: "I moved this site from Jekyll to Astro in October 2025 and kept the feed, the old posts and the analytics."
date: 2025-10-12
showcaseOrder: 3
tags: ["astro", "jekyll", "website"]
---

I moved this website from Jekyll to Astro. The rewrite landed in October 2025.

## Why I left Jekyll

Small changes meant digging through templates or writing another Liquid helper. The site had grown seven Jekyll plugins, from the feed and sitemap to a lazy-loading one, plus a Gemfile that needed Ruby and a Sass compiler to build anything. Every layout tweak cost more than it should have.

## What Astro gave me

Pages are components now. I write a piece of markup once and reuse it, in TypeScript instead of Liquid. The blog posts live in a content collection, and the build is a plain `npm` run.

## What stayed

- The RSS feed, with redirects from the old URLs (`/rss.xml` and `/posts/...`).
- The archive of older posts.
- [Goatcounter](https://www.goatcounter.com/) for analytics: no cookies, no tracking.

I also reworked the page structure and copy while I was at it. That part was less about Astro and more about finally cleaning up.

Curious how the site looked before? [This post](/blog/recent-changes-on-my-website/) describes the switch to Jekyll.
