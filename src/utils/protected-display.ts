import { protectedContentConfig } from "@/config";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";

export type PostDisplayInput = {
  data: {
    slug: string;
    protected?: boolean;
    title: string;
    description?: string;
    tags: string[];
    category?: string | null;
    image?: string;
  };
};

export type GalleryDisplayInput = {
  data: {
    slug: string;
    protected?: boolean;
    title: string;
    description?: string;
    tags: string[];
    cover?: string;
  };
};

export type ContentDisplayMetadata = {
  title: string;
  description: string;
  tags: string[];
  category: string;
  cover: string;
  isProtected: boolean;
  slug: string;
};

export function getPostDisplay(
  entry: PostDisplayInput,
): ContentDisplayMetadata {
  const data = entry.data;
  if (data.protected) {
    return {
      title: i18n(I18nKey.protectedContentTitle),
      description: i18n(I18nKey.protectedContentDescription),
      tags: [i18n(I18nKey.protectedContentTag)],
      category: "",
      cover: protectedContentConfig.placeholderCover,
      isProtected: true,
      slug: data.slug,
    };
  }

  return {
    title: data.title,
    description: data.description ?? "",
    tags: data.tags,
    category: data.category ?? "",
    cover: data.image ?? "",
    isProtected: false,
    slug: data.slug,
  };
}

export function getGalleryDisplay(
  album: GalleryDisplayInput,
): ContentDisplayMetadata {
  const data = album.data;
  if (data.protected) {
    return {
      title: i18n(I18nKey.protectedContentTitle),
      description: i18n(I18nKey.protectedContentDescription),
      tags: [i18n(I18nKey.protectedContentTag)],
      category: "",
      cover: protectedContentConfig.placeholderCover,
      isProtected: true,
      slug: data.slug,
    };
  }

  return {
    title: data.title,
    description: data.description ?? "",
    tags: data.tags,
    category: "",
    cover: data.cover ?? "",
    isProtected: false,
    slug: data.slug,
  };
}

export function getPostDisplayTitle(entry: {
  data: { title: string; protected?: boolean };
}): string {
  return entry.data.protected
    ? i18n(I18nKey.protectedContentTitle)
    : entry.data.title;
}
