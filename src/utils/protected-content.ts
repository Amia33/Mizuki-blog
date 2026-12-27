import { getCollection } from "astro:content";
import type { GalleryEntry, PostEntry } from "@/types/content";
import { getSortedPosts } from "@utils/content-utils";

export type ProtectedTargetType = "post" | "gallery";

export async function getPostBySlug(
  slug: string,
): Promise<PostEntry | undefined> {
  const posts = await getCollection(
    "posts",
    ({ data }) => data.draft !== true && data.slug === slug,
  );
  return posts[0];
}

export async function getGalleryBySlug(
  slug: string,
): Promise<GalleryEntry | undefined> {
  const galleries = await getCollection(
    "gallery",
    ({ data }) => data.draft !== true && data.slug === slug,
  );
  return galleries[0];
}

export async function getProtectedTarget(
  type: ProtectedTargetType,
  slug: string,
): Promise<
  | {
      entry: PostEntry | GalleryEntry;
      passwordHash: string;
    }
  | undefined
> {
  const entry =
    type === "post" ? await getPostBySlug(slug) : await getGalleryBySlug(slug);
  if (!entry || !entry.data.protected || !entry.data.passwordHash) {
    return undefined;
  }
  return { entry, passwordHash: entry.data.passwordHash };
}

export async function getProtectedEntries(): Promise<
  { type: ProtectedTargetType; entry: PostEntry | GalleryEntry }[]
> {
  const [posts, galleries] = await Promise.all([
    getSortedPosts(),
    getCollection("gallery", ({ data }) => !data.draft && data.protected),
  ]);
  return [
    ...posts
      .filter((entry) => entry.data.protected)
      .map((entry) => ({ type: "post" as const, entry })),
    ...galleries.map((entry) => ({ type: "gallery" as const, entry })),
  ];
}
