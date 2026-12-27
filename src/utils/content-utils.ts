import { getCollection, render } from "astro:content";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { siteConfig } from "@/config";
import type { SiteLang } from "@/types/config";
import type {
  Category,
  PostEntry,
  PostRemarkMeta,
  PostStats,
  Series,
  Tag,
} from "@/types/content";
import { getCategoryUrl } from "@utils/url-utils";

function timeOrFallback(date: Date | undefined, fallback: Date): number {
  return (date ?? fallback).getTime();
}

export function comparePosts(a: PostEntry, b: PostEntry): number {
  if (a.data.priority !== b.data.priority) {
    return b.data.priority - a.data.priority;
  }

  const publishedDiff = b.data.published.getTime() - a.data.published.getTime();
  if (publishedDiff !== 0) return publishedDiff;

  const updatedA = timeOrFallback(a.data.updated, a.data.published);
  const updatedB = timeOrFallback(b.data.updated, b.data.published);
  const updatedDiff = updatedB - updatedA;
  if (updatedDiff !== 0) return updatedDiff;

  return a.data.slug.localeCompare(b.data.slug);
}

export async function getSortedPosts(): Promise<PostEntry[]> {
  const posts = await getCollection("posts", ({ data }) => data.draft !== true);
  return posts.sort(comparePosts);
}

export function sortBySeriesOrder(a: PostEntry, b: PostEntry): number {
  const ao = a.data.seriesOrder;
  const bo = b.data.seriesOrder;
  if (ao !== undefined && bo !== undefined) {
    if (ao !== bo) return ao - bo;
  } else if (ao === undefined && bo !== undefined) {
    return 1;
  } else if (ao !== undefined && bo === undefined) {
    return -1;
  }
  return (
    b.data.published.getTime() - a.data.published.getTime() ||
    a.data.title.localeCompare(b.data.title)
  );
}

export async function getSeriesPosts(currentPost: PostEntry): Promise<{
  seriesName: string;
  posts: PostEntry[];
  currentIndex: number;
} | null> {
  const seriesName = currentPost.data.series.trim();
  if (!seriesName) return null;

  const allPosts = await getSortedPosts();
  const posts = allPosts
    .filter(
      (post) =>
        post.data.series.trim() === seriesName &&
        (!post.data.protected || post.data.slug === currentPost.data.slug),
    )
    .sort(sortBySeriesOrder);
  const currentIndex = posts.findIndex(
    (post) => post.data.slug === currentPost.data.slug,
  );
  return { seriesName, posts, currentIndex };
}

export async function getSeriesList(): Promise<Series[]> {
  const allPosts = await getSortedPosts();
  const groupMap = new Map<string, PostEntry[]>();
  for (const post of allPosts) {
    if (post.data.protected) continue;
    const name = post.data.series.trim();
    if (!name) continue;
    const list = groupMap.get(name) ?? [];
    list.push(post);
    groupMap.set(name, list);
  }

  return Array.from(groupMap.entries())
    .map(([name, posts]) => {
      posts.sort(sortBySeriesOrder);
      return { name, count: posts.length, posts };
    })
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

const statsCache = new Map<string, PostStats>();

export async function getPostStats(post: PostEntry): Promise<PostStats> {
  const cached = statsCache.get(post.data.slug);
  if (cached) return cached;

  const { remarkPluginFrontmatter } = await render(post);
  const meta = remarkPluginFrontmatter as PostRemarkMeta;
  const stats: PostStats = {
    words: Math.max(0, Math.round(Number(meta.words ?? 0))),
    minutes: Math.max(1, Math.round(Number(meta.minutes ?? 1))),
  };
  statsCache.set(post.data.slug, stats);
  return stats;
}

export async function getTagList(): Promise<Tag[]> {
  const allBlogPosts = await getCollection(
    "posts",
    ({ data }) => data.draft !== true && !data.protected,
  );
  const countMap: Record<string, number> = {};
  for (const post of allBlogPosts) {
    for (const tag of post.data.tags) {
      countMap[tag] = (countMap[tag] ?? 0) + 1;
    }
  }
  const keys = Object.keys(countMap).sort((a, b) => {
    const countDiff = (countMap[b] ?? 0) - (countMap[a] ?? 0);
    if (countDiff !== 0) return countDiff;
    return a.toLowerCase().localeCompare(b.toLowerCase());
  });
  return keys.map((key) => ({ name: key, count: countMap[key] ?? 0 }));
}

export async function getCategoryList(): Promise<Category[]> {
  const allBlogPosts = await getCollection(
    "posts",
    ({ data }) => data.draft !== true && !data.protected,
  );
  const count: Record<string, number> = {};

  for (const post of allBlogPosts) {
    const category = post.data.category;
    if (!category || category.trim() === "") {
      const ucKey = i18n(I18nKey.uncategorized);
      count[ucKey] = (count[ucKey] ?? 0) + 1;
      continue;
    }
    const categoryName = category.trim();
    count[categoryName] = (count[categoryName] ?? 0) + 1;
  }

  const list = Object.keys(count).sort((a, b) =>
    a.toLowerCase().localeCompare(b.toLowerCase()),
  );

  return list.map((name) => ({
    name,
    count: count[name] ?? 0,
    url: getCategoryUrl(name === i18n(I18nKey.uncategorized) ? null : name),
  }));
}

export function getSiteLang(): SiteLang {
  return siteConfig.lang;
}
