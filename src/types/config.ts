import type { ImageMetadata } from "astro";

export type SiteLang = "en" | "zh_TW" | "ja_JP";

export type BannerCreditConfig = {
  enable: boolean;
  text: string;
  url?: string;
};

export type BannerConfig = {
  enable: boolean;
  src: ImageMetadata;
  position: "top" | "center" | "bottom";
  credit: BannerCreditConfig;
};

export type TocConfig = {
  enable: boolean;
  depth: 1 | 2 | 3;
};

export type SiteConfig = {
  title: string;
  subtitle: string;
  description: string;
  lang: SiteLang;
  pageSize: number;
  banner: BannerConfig;
  toc: TocConfig;
};

export type ProfileConfig = {
  avatar: ImageMetadata;
  name: string;
  bio: string;
};
