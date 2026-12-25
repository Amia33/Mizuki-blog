import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const slugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

const posts = defineCollection({
  loader: glob({
    base: "./src/content/posts",
    pattern: "**/index.mdx",
  }),
  schema: z.object({
    title: z.string(),
    slug: slugSchema,
    published: z.coerce.date(),
    updated: z.coerce.date().optional(),
    draft: z.boolean().default(true),
    description: z.string().optional().default(""),
    image: z.string().optional().default(""),
    tags: z.array(z.string()).default([]),
    category: z.string().nullable().optional().default(""),
    priority: z.number().int().default(0),
    series: z.string().optional().default(""),
    seriesOrder: z.number().int().positive().optional(),
  }),
});

const timeline = defineCollection({
  loader: glob({
    base: "./src/content/timeline",
    pattern: "**/index.mdx",
  }),
  schema: z.object({
    slug: z.string().regex(/^\d{10}$/),
    published: z.coerce.date(),
    pinned: z.boolean().default(false),
    location: z.string().optional().default(""),
  }),
});

const gallery = defineCollection({
  loader: glob({
    base: "./src/content/gallery",
    pattern: "**/index.mdx",
  }),
  schema: z.object({
    slug: slugSchema,
    title: z.string(),
    description: z.string().optional().default(""),
    date: z.coerce.date().optional(),
    location: z.string().optional().default(""),
    tags: z.array(z.string()).default([]),
    cover: z.string().optional().default(""),
    draft: z.boolean().default(false),
  }),
});

export const collections = { posts, timeline, gallery };
