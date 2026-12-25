import type { CollectionEntry } from "astro:content";

export type PostEntry = CollectionEntry<"posts">;

export type TimelineEntry = CollectionEntry<"timeline">;

export type GalleryEntry = CollectionEntry<"gallery">;

export type PostRemarkMeta = {
  words?: number;
  minutes?: number;
};

export type PostStats = {
  words: number;
  minutes: number;
};

export type Series = {
  name: string;
  count: number;
  posts: PostEntry[];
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
