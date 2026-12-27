import { getCollection } from "astro:content";
import type { ImageMetadata } from "astro";
import path from "node:path";
import type { GalleryEntry } from "@/types/content";
import { resolveProtectedAssetUrl } from "@utils/protected-media";
import { PUBLIC_GALLERY_IMAGE_LOADERS } from "virtual:mizuki-public-gallery-images";

const galleryImageLoaders = PUBLIC_GALLERY_IMAGE_LOADERS;

function getGalleryFolderName(entry: GalleryEntry): string {
  const id = entry.id.replace(/\/index$/i, "").replace(/^index$/i, "");
  if (id) return id;
  const filePath = (entry as GalleryEntry & { filePath?: string }).filePath;
  return filePath ? path.basename(path.dirname(filePath)) : "";
}

function validateGalleryEntry(entry: GalleryEntry): void {
  const folder = getGalleryFolderName(entry);
  if (folder && folder !== entry.data.slug) {
    throw new Error(
      `[gallery] Slug "${entry.data.slug}" does not match folder "${folder}" in ${entry.id}.`,
    );
  }
}

export async function getAlbums(): Promise<GalleryEntry[]> {
  const albums = await getCollection("gallery", ({ data }) => !data.draft);
  for (const album of albums) validateGalleryEntry(album);
  return albums.sort((a, b) => {
    const aTime = a.data.date?.getTime() ?? 0;
    const bTime = b.data.date?.getTime() ?? 0;
    return bTime - aTime || a.data.title.localeCompare(b.data.title);
  });
}

export async function getAlbumBySlug(
  slug: string,
): Promise<GalleryEntry | undefined> {
  const albums = await getAlbums();
  return albums.find((album) => album.data.slug === slug);
}

export async function getGalleryBySlug(
  slug: string,
): Promise<GalleryEntry | undefined> {
  return getAlbumBySlug(slug);
}

export async function resolveGalleryCover(
  album: GalleryEntry,
): Promise<ImageMetadata | string | undefined> {
  const cover = album.data.cover.trim();
  if (!cover) return undefined;
  if (album.data.protected) {
    return (
      resolveProtectedAssetUrl("gallery", album.data.slug, cover) ?? undefined
    );
  }
  if (
    /^(?:https?:)?\/\//i.test(cover) ||
    cover.startsWith("/") ||
    cover.startsWith("data:")
  ) {
    return cover;
  }

  const normalized = cover.replace(/^\.\//, "");
  const key = path.posix.normalize(
    path.posix.join("/src/content/gallery", album.data.slug, normalized),
  );
  const loader = galleryImageLoaders[key];
  if (!loader) return undefined;
  return await loader();
}
