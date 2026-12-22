import type { CollectionEntry } from "astro:content";

export type PostEntry = CollectionEntry<"posts">;

export type PostRemarkMeta = {
  words?: number;
  minutes?: number;
};

export type PostStats = {
  words: number;
  minutes: number;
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
