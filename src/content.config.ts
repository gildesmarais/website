import { defineCollection, z } from "astro:content"
import { file, glob } from "astro/loaders"
import { resumeEntrySchema } from "./data/resume"

const blog = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/blog" }),
  schema: z.object({
    title: z.string(),
    // Shorter title for the OG card, when the real one does not fit three lines.
    ogTitle: z.string().optional(),
    date: z.date(),
    updated: z.date().optional(),
    language: z.string().default("en"),
    draft: z.boolean().default(false),
    showcaseOrder: z.number().int().positive().optional(),
    listed: z.boolean().default(true),
    description: z.string().optional(),
    metaTitle: z.string().optional(),
    toc: z.boolean().default(true),
  }),
})

// Generated data; see AGENTS.md.
const resume = defineCollection({
  loader: file("src/content/resume.yaml"),
  schema: resumeEntrySchema,
})

export const collections = { blog, resume }
