import type { ImageMetadata, MarkdownHeading } from "astro";

export type BaseHeadProps = {
  title: string;
  description: string;
  image?: ImageMetadata;
  article?: boolean;
  noindex?: boolean;
};

export type LayoutProps = {
  title?: string;
  description?: string;
  image?: ImageMetadata;
  article?: boolean;
  noindex?: boolean;
};

export type MainGridLayoutProps = LayoutProps & {
  isHome?: boolean;
  isPostPage?: boolean;
  headings?: MarkdownHeading[];
  bannerTitle?: string;
  currentPostCategory?: string | null;
};
