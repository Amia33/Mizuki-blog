import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { shouldUploadProtectedAssets } from "../../scripts/upload-protected-assets.mjs";
import {
  getProtectedAssetTargets,
  scanContent,
} from "../../src/integrations/protected-assets-scan.mjs";

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

describe("protected asset uploader helpers", () => {
  it("enables uploads only explicitly or in Workers CI with R2 credentials", () => {
    expect(shouldUploadProtectedAssets({})).toBe(false);
    expect(
      shouldUploadProtectedAssets({
        WORKERS_CI: "1",
      }),
    ).toBe(false);
    expect(
      shouldUploadProtectedAssets({
        WORKERS_CI: "1",
        RCLONE_CONFIG_R2_ACCESS_KEY_ID: "key",
        RCLONE_CONFIG_R2_SECRET_ACCESS_KEY: "secret",
      }),
    ).toBe(true);
    expect(
      shouldUploadProtectedAssets({
        WORKERS_CI: "1",
        R2_ACCESS_KEY_ID: "key",
        R2_SECRET_ACCESS_KEY: "secret",
      }),
    ).toBe(true);
    expect(
      shouldUploadProtectedAssets({
        PROTECTED_ASSET_UPLOAD: "1",
      }),
    ).toBe(true);
    expect(
      shouldUploadProtectedAssets({
        PROTECTED_ASSET_UPLOAD: "0",
        WORKERS_CI: "1",
        R2_ACCESS_KEY_ID: "key",
        R2_SECRET_ACCESS_KEY: "secret",
      }),
    ).toBe(false);
  });

  it("scans protected demo targets independently of public entries", () => {
    const targets = getProtectedAssetTargets(REPO_ROOT);
    const post = targets.find(
      (target) => target.type === "post" && target.slug === "protected-demo",
    );
    const gallery = targets.find(
      (target) => target.type === "gallery" && target.slug === "protected-demo",
    );
    expect(post?.files).toEqual(["body.svg", "clip.mp4", "cover.svg"]);
    expect(gallery?.files).toEqual(["body.svg", "cover.svg"]);
    expect(
      targets.some(
        (target) =>
          target.type === "post" && target.slug === "feature-showcase",
      ),
    ).toBe(false);
  });

  it("collects video assets for protected targets and keeps public maps image-only", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "mizuki-scan-"));
    try {
      const write = (relativePath, content) => {
        const fullPath = path.join(root, relativePath);
        fs.mkdirSync(path.dirname(fullPath), { recursive: true });
        fs.writeFileSync(fullPath, content);
      };
      write(
        "src/content/posts/protected-video/index.mdx",
        '---\nslug: "protected-video"\nprotected: true\n---\n',
      );
      write("src/content/posts/protected-video/clip.mp4", "video");
      write("src/content/posts/protected-video/poster.webp", "image");
      write("src/content/posts/protected-video/notes.txt", "ignored");
      write(
        "src/content/posts/public-video/index.mdx",
        '---\nslug: "public-video"\ndraft: false\nprotected: false\n---\n',
      );
      write("src/content/posts/public-video/clip.mp4", "video");
      write("src/content/posts/public-video/cover.webp", "image");

      const result = scanContent(root);
      expect(result.protectedTargets).toEqual([
        expect.objectContaining({
          type: "post",
          slug: "protected-video",
          files: ["clip.mp4", "poster.webp"],
        }),
      ]);
      expect(result.publicPosts).toEqual([
        expect.objectContaining({
          type: "post",
          slug: "public-video",
          files: ["cover.webp"],
        }),
      ]);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});
