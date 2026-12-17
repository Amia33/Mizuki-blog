import { type CollectionEntry, getCollection } from "astro:content";
import readingTime from "reading-time";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { getCategoryUrl, getPostUrlBySlug } from "@utils/url-utils";

export type PostLink = {
  title: string;
  slug: string;
};

export type PostView = {
  entry: CollectionEntry<"posts">;
  id: string;
  slug: string;
  data: CollectionEntry<"posts">["data"];
  body: string;
  url: string;
  words: number;
  minutes: number;
  excerpt: string;
  prev?: PostLink;
  next?: PostLink;
};

export type Tag = {
  name: string;
  count: number;
};

export type Category = {
  name: string;
  count: number;
  url: string;
};

export function getPostSlug(entry: CollectionEntry<"posts">): string {
  return entry.data.slug;
}

function extractExcerpt(body: string): string {
  const blocks = body.split(/\n\s*\n/);
  for (const block of blocks) {
    const text = block.trim();
    if (!text || /^(#|import\s|export\s|<|>|```|---|\|)/.test(text)) {
      continue;
    }
    return text
      .replace(/[*_`~[\]()]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 240);
  }
  return "";
}

function createPostView(entry: CollectionEntry<"posts">): PostView {
  const body = entry.body ?? "";
  const stats = readingTime(body);
  return {
    entry,
    id: entry.id,
    slug: getPostSlug(entry),
    data: entry.data,
    body,
    url: getPostUrlBySlug(entry.data.slug),
    words: Math.round(stats.words),
    minutes: Math.max(1, Math.round(stats.minutes)),
    excerpt: entry.data.description || extractExcerpt(body),
  };
}

function validatePosts(posts: CollectionEntry<"posts">[]) {
  const seen = new Set<string>();
  for (const post of posts) {
    const slug = post.data.slug;
    if (!slug || !slug.trim()) {
      throw new Error(
        `Post "${post.id}" is missing a required non-empty slug.`,
      );
    }
    if (seen.has(slug)) {
      throw new Error(`Duplicate post slug "${slug}" found in content.`);
    }
    seen.add(slug);
  }
}

async function getRawSortedPosts() {
  const allBlogPosts = await getCollection("posts", ({ data }) => {
    return import.meta.env.PROD ? data.draft !== true : true;
  });
  validatePosts(allBlogPosts);
  return allBlogPosts.sort((a, b) => {
    const dateA = new Date(a.data.published).getTime();
    const dateB = new Date(b.data.published).getTime();
    return dateB - dateA;
  });
}

export async function getSortedPosts(): Promise<PostView[]> {
  const sorted = await getRawSortedPosts();
  const views = sorted.map(createPostView);

  for (let i = 0; i < views.length; i++) {
    if (i > 0) {
      views[i].next = {
        title: views[i - 1].data.title,
        slug: views[i - 1].slug,
      };
    }
    if (i < views.length - 1) {
      views[i].prev = {
        title: views[i + 1].data.title,
        slug: views[i + 1].slug,
      };
    }
  }

  return views;
}

export async function getSortedPostsList(): Promise<PostView[]> {
  return getSortedPosts();
}

export async function getTagList(): Promise<Tag[]> {
  const allBlogPosts = await getRawSortedPosts();
  const countMap: Record<string, number> = {};
  for (const post of allBlogPosts) {
    for (const tag of post.data.tags) {
      countMap[tag] = (countMap[tag] ?? 0) + 1;
    }
  }
  return Object.keys(countMap)
    .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))
    .map((name) => ({ name, count: countMap[name] }));
}

export async function getCategoryList(): Promise<Category[]> {
  const allBlogPosts = await getRawSortedPosts();
  const count: Record<string, number> = {};
  for (const post of allBlogPosts) {
    if (!post.data.category) {
      const ucKey = i18n(I18nKey.uncategorized);
      count[ucKey] = (count[ucKey] ?? 0) + 1;
      continue;
    }
    const categoryName = String(post.data.category).trim();
    count[categoryName] = (count[categoryName] ?? 0) + 1;
  }
  return Object.keys(count)
    .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))
    .map((name) => ({
      name,
      count: count[name],
      url: getCategoryUrl(name),
    }));
}
