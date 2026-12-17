import type { SiteConfig } from "@/types/siteconfig";

export const siteConfig = {
  title: "Mizuki",
  subtitle: "A personal blog",
  description:
    "Mizuki — a personal blog about code, life and everything in between.",
  siteUrl: "https://446256.xyz",
  lang: "en",
  pagination: {
    postsPerPage: 8,
  },
  toc: {
    enable: true,
    depth: 2,
  },
  favicon: [],
} satisfies SiteConfig;
