import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  matchesPinnedRcloneVersion,
  shouldUploadProtectedAssets,
  shouldUploadProtectedAssetsForBranch,
  uploadProtectedAssets,
  verifyRcloneChecksum,
} from "../../scripts/upload-protected-assets.mjs";
import {
  getProtectedAssetTargets,
  scanContent,
} from "../../src/integrations/protected-assets-scan.mjs";
import {
  buildRcloneDownloadUrl,
  RCLONE_SHA256,
  RCLONE_VERSION,
} from "../../src/constants/upload.ts";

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

  it("uploads only from the protected asset production branch", () => {
    expect(shouldUploadProtectedAssetsForBranch({})).toBe(false);
    expect(
      shouldUploadProtectedAssetsForBranch({ WORKERS_CI_BRANCH: "feature" }),
    ).toBe(false);
    expect(
      shouldUploadProtectedAssetsForBranch({ WORKERS_CI_BRANCH: "master" }),
    ).toBe(true);
    expect(
      shouldUploadProtectedAssetsForBranch({
        WORKERS_CI: "1",
        R2_ACCESS_KEY_ID: "key",
      }),
    ).toBe(false);
  });

  it("skips rclone uploads on non-production branches", async () => {
    const result = await uploadProtectedAssets({
      env: {
        PROTECTED_ASSET_UPLOAD: "1",
        WORKERS_CI_BRANCH: "feature",
      },
    });
    expect(result).toEqual({ skipped: true, uploaded: 0 });
  });

  it("pins and verifies the rclone download", () => {
    expect(RCLONE_VERSION).toMatch(/^v\d+\.\d+\.\d+$/);
    expect(RCLONE_SHA256).toMatch(/^[a-f0-9]{64}$/);
    expect(buildRcloneDownloadUrl()).toBe(
      `https://downloads.rclone.org/${RCLONE_VERSION}/rclone-${RCLONE_VERSION}-linux-amd64.zip`,
    );
    const archive = Buffer.from("rclone archive bytes");
    const digest = createHash("sha256").update(archive).digest("hex");
    expect(verifyRcloneChecksum(archive, digest)).toBe(true);
    expect(verifyRcloneChecksum(archive, digest.toUpperCase())).toBe(true);
    expect(verifyRcloneChecksum(archive, "0".repeat(64))).toBe(false);
    expect(verifyRcloneChecksum(archive, "not-a-checksum")).toBe(false);
    expect(
      matchesPinnedRcloneVersion(
        `rclone ${RCLONE_VERSION}\n- os/version: linux`,
      ),
    ).toBe(true);
    expect(matchesPinnedRcloneVersion("rclone v0.0.1")).toBe(false);
  });

  it("scans protected demo targets independently of public entries", () => {
    const targets = getProtectedAssetTargets(REPO_ROOT);
    const post = targets.find(
      (target) => target.type === "post" && target.slug === "protected-demo",
    );
    const gallery = targets.find(
      (target) => target.type === "gallery" && target.slug === "protected-demo",
    );
    expect(post?.files).toEqual(["body.webp", "clip.mp4", "cover.webp"]);
    expect(gallery?.files).toEqual(["body.webp", "cover.webp"]);
    expect(
      targets.some(
        (target) =>
          target.type === "post" && target.slug === "feature-showcase",
      ),
    ).toBe(false);
  });

  it("collects video assets for protected targets and ignores svg", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "mizuki-scan-"));
    try {
      const write = (relativePath: string, content: string) => {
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
      write("src/content/posts/protected-video/icon.svg", "svg");
      write("src/content/posts/protected-video/notes.txt", "ignored");
      write(
        "src/content/posts/public-video/index.mdx",
        '---\nslug: "public-video"\ndraft: false\nprotected: false\n---\n',
      );
      write("src/content/posts/public-video/clip.mp4", "video");
      write("src/content/posts/public-video/cover.webp", "image");
      write("src/content/posts/public-video/icon.svg", "svg");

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
