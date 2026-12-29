import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { contentSlugSchema } from "./utils/content-frontmatter";
import { validateProtectedFrontmatter } from "./utils/protected-schema";

const protectedFields = {
  protected: z.boolean().default(false),
  passwordHash: z.string().optional(),
  passwordHint: z.string().optional(),
};

function requireProtectedFields(
  data: {
    protected: boolean;
    passwordHash?: string;
    passwordHint?: string;
  },
  ctx: z.RefinementCtx,
) {
  const result = validateProtectedFrontmatter(data);
  if (!result.ok) {
    ctx.addIssue({
      code: "custom",
      path: [result.field],
      message: result.message,
    });
  }
}

const posts = defineCollection({
  loader: glob({
    base: "./src/content/posts",
    pattern: "**/index.mdx",
  }),
  schema: z
    .object({
      title: z.string(),
      slug: contentSlugSchema,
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
      ...protectedFields,
    })
    .superRefine(requireProtectedFields),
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
  schema: z
    .object({
      slug: contentSlugSchema,
      title: z.string(),
      description: z.string().optional().default(""),
      date: z.coerce.date().optional(),
      location: z.string().optional().default(""),
      tags: z.array(z.string()).default([]),
      cover: z.string().optional().default(""),
      draft: z.boolean().default(false),
      ...protectedFields,
    })
    .superRefine(requireProtectedFields),
});

export const collections = { posts, timeline, gallery };
