import fs from "node:fs";
import path from "node:path";
import { readScanFrontmatter } from "../utils/content-frontmatter.ts";

export const PROTECTED_ASSET_IMAGE_PATTERN = /\.(?:png|jpe?g|webp|avif|gif)$/i;
export const PROTECTED_ASSET_VIDEO_PATTERN = /\.(?:mp4|m4v|webm|ogv|ogg|mov)$/i;
export const PROTECTED_ASSET_FILE_PATTERN =
  /\.(?:png|jpe?g|webp|avif|gif|mp4|m4v|webm|ogv|ogg|mov)$/i;

export function collectAssetFiles(
  dir,
  pattern = PROTECTED_ASSET_FILE_PATTERN,
  baseDir = dir,
) {
  const files = [];
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectAssetFiles(full, pattern, baseDir));
    } else if (pattern.test(entry.name)) {
      files.push(path.relative(baseDir, full).split(path.sep).join("/"));
    }
  }
  return files.sort();
}

export function collectImageFiles(dir, baseDir = dir) {
  return collectAssetFiles(dir, PROTECTED_ASSET_IMAGE_PATTERN, baseDir);
}

export function scanContent(root) {
  const protectedTargets = [];
  const publicPosts = [];
  const publicGalleries = [];

  for (const [type, relativeBase] of [
    ["post", "src/content/posts"],
    ["gallery", "src/content/gallery"],
  ]) {
    const baseDir = path.resolve(root, relativeBase);
    if (!fs.existsSync(baseDir)) continue;
    for (const entry of fs.readdirSync(baseDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const dir = path.resolve(baseDir, entry.name);
      const indexFile = path.join(dir, "index.mdx");
      if (!fs.existsSync(indexFile)) continue;
      const { slug, isProtected, isDraft } = readScanFrontmatter(
        fs.readFileSync(indexFile, "utf8"),
        {
          collection: type === "post" ? "post" : "gallery",
          folderName: entry.name,
          filePath: indexFile,
        },
      );
      const files = isProtected
        ? collectAssetFiles(dir)
        : collectImageFiles(dir);
      if (isProtected) {
        protectedTargets.push({ type, slug, dir, files });
      } else if (!isDraft) {
        if (type === "post") {
          publicPosts.push({ type, slug, dir, files });
        } else {
          publicGalleries.push({ type, slug, dir, files });
        }
      }
    }
  }

  return { protectedTargets, publicPosts, publicGalleries };
}

export function getProtectedAssetTargets(root) {
  return scanContent(root).protectedTargets;
}
