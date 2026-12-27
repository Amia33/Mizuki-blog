import { describe, expect, it } from "vitest";
import {
  getProtectedAssetContentType,
  normalizeProtectedAssetFile,
} from "@utils/protected-asset-data";
import {
  buildProtectedMediaUrl,
  protectedMediaHeaders,
  protectedMediaPlaceholderResponse,
  PROTECTED_MEDIA_PLACEHOLDER_SVG,
  resolveProtectedAssetUrl,
} from "@utils/protected-media";

describe("protected asset helpers", () => {
  it("normalizes safe relative image paths only", () => {
    expect(normalizeProtectedAssetFile("./body.svg")).toBeNull();
    expect(normalizeProtectedAssetFile("body.svg")).toBe("body.svg");
    expect(normalizeProtectedAssetFile("nested/body.jpg")).toBe(
      "nested/body.jpg",
    );
    expect(normalizeProtectedAssetFile("../secret.png")).toBeNull();
    expect(normalizeProtectedAssetFile("/etc/passwd.png")).toBeNull();
    expect(normalizeProtectedAssetFile("folder//body.png")).toBeNull();
    expect(normalizeProtectedAssetFile("body.txt")).toBeNull();
    expect(normalizeProtectedAssetFile("body.svg\\x")).toBeNull();
  });

  it("maps known image extensions to content types", () => {
    expect(getProtectedAssetContentType("cover.svg")).toBe("image/svg+xml");
    expect(getProtectedAssetContentType("nested/body.JPG")).toBe("image/jpeg");
    expect(getProtectedAssetContentType("photo.webp")).toBe("image/webp");
    expect(getProtectedAssetContentType("archive.bin")).toBe(
      "application/octet-stream",
    );
  });

  it("builds encoded media URLs, headers, and placeholder responses", () => {
    expect(
      buildProtectedMediaUrl("post", "protected-demo", "nested/body 1.svg"),
    ).toBe("/media/post/protected-demo/nested/body%201.svg");
    expect(buildProtectedMediaUrl("gallery", "slug", "../bad.png")).toBeNull();
    expect(resolveProtectedAssetUrl("post", "slug", "./cover.jpg")).toBe(
      "/media/post/slug/cover.jpg",
    );
    expect(
      resolveProtectedAssetUrl("post", "slug", "https://example.com/a.jpg"),
    ).toBe("https://example.com/a.jpg");
    expect(resolveProtectedAssetUrl("post", "slug", "")).toBeNull();

    const headers = protectedMediaHeaders("image/svg+xml");
    expect(headers).toMatchObject({
      "Content-Type": "image/svg+xml",
      "Content-Disposition": "inline",
      "Cache-Control": "private, max-age=60",
      Vary: "Cookie",
      "Cloudflare-CDN-Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
      "X-Content-Type-Options": "nosniff",
    });

    const placeholder = protectedMediaPlaceholderResponse();
    expect(placeholder.status).toBe(200);
    expect(placeholder.headers.get("content-type")).toBe(
      "image/svg+xml; charset=utf-8",
    );
    expect(placeholder.headers.get("cache-control")).toBe("no-store");
    expect(placeholder.headers.get("x-robots-tag")).toBe(
      "noindex, nofollow, noarchive",
    );
    expect(PROTECTED_MEDIA_PLACEHOLDER_SVG).toContain("Protected media");
  });
});
