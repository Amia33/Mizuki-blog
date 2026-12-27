import fs from "node:fs";
import path from "node:path";

export const PROTECTED_ASSET_IMAGE_PATTERN =
  /\.(?:png|jpe?g|webp|avif|gif|svg)$/i;

function parseFrontmatter(text) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  return match ? match[1] : "";
}

function parseBoolean(frontmatter, key, fallback) {
  const match = frontmatter.match(
    new RegExp(`^\\s*${key}\\s*:\\s*(true|false)\\s*$`, "mi"),
  );
  if (!match) return fallback;
  return match[1].toLowerCase() === "true";
}

function parseSlug(frontmatter, fallback) {
  const match = frontmatter.match(/^\s*slug\s*:\s*["']?([a-z0-9-]+)["']?/m);
  return match?.[1] ?? fallback;
}

export function collectImageFiles(dir, baseDir = dir) {
  const files = [];
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...collectImageFiles(full, baseDir));
    else if (PROTECTED_ASSET_IMAGE_PATTERN.test(entry.name)) {
      files.push(path.relative(baseDir, full).split(path.sep).join("/"));
    }
  }
  return files.sort();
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
      const frontmatter = parseFrontmatter(fs.readFileSync(indexFile, "utf8"));
      const slug = parseSlug(frontmatter, entry.name);
      const isProtected = parseBoolean(frontmatter, "protected", false);
      const isDraft = parseBoolean(
        frontmatter,
        "draft",
        type === "post" ? true : false,
      );
      const files = collectImageFiles(dir);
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
