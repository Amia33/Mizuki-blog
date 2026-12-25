import type { ImageMetadata } from "astro";

export type GalleryImageItem = {
  src: ImageMetadata | string;
  alt?: string;
  caption?: string;
};

export type GalleryImages = (ImageMetadata | GalleryImageItem)[];
