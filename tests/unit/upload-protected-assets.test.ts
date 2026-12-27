import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { shouldUploadProtectedAssets } from "../../scripts/upload-protected-assets.mjs";
import { getProtectedAssetTargets } from "../../src/integrations/protected-assets-scan.mjs";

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
    expect(post?.files).toEqual(["body.svg", "cover.svg"]);
    expect(gallery?.files).toEqual(["body.svg", "cover.svg"]);
    expect(
      targets.some(
        (target) =>
          target.type === "post" && target.slug === "feature-showcase",
      ),
    ).toBe(false);
  });
});
