import type { ImageMetadata } from "astro";

export type SiteLang = "en-US" | "zh-TW" | "ja-JP";

export type BannerConfig = {
  enable: boolean;
  src: ImageMetadata;
  position: "top" | "center" | "bottom";
  waves?: boolean;
};

export type TocConfig = {
  enable: boolean;
  depth: 1 | 2 | 3;
};

export type PostConfig = {
  showLastModified: boolean;
  outdatedThresholdDays: number;
};

export type AnalyticsConfig = {
  googleAnalyticsId?: string;
  cloudflareAnalyticsToken?: string;
};

export type SiteConfig = {
  title: string;
  subtitle: string;
  description: string;
  lang: SiteLang;
  pageSize: number;
  banner: BannerConfig;
  toc: TocConfig;
  post: PostConfig;
  categoryBar: boolean;
  siteStartDate: string;
  analytics: AnalyticsConfig;
};

export type ProfileConfig = {
  avatar: ImageMetadata;
  name: string;
  bio: string;
};

export type ProtectedContentConfig = {
  turnstileSiteKey: string;
  sessionTtlSeconds: number;
  placeholderCover: string;
};

export type WeatherConfig = {
  dataUrl: string;
};
