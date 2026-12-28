import { describe, expect, it } from "vitest";
import {
  getProtectedAssetContentType,
  normalizeProtectedAssetFile,
} from "@utils/protected-asset-data";
import {
  buildProtectedMediaUrl,
  parseByteRange,
  protectedMediaHeaders,
  protectedMediaPlaceholderResponse,
  protectedMediaRangeNotSatisfiableResponse,
  PROTECTED_MEDIA_PLACEHOLDER_SVG,
  resolveProtectedAssetUrl,
} from "@utils/protected-media";

describe("protected asset helpers", () => {
  it("normalizes safe relative image and video paths only", () => {
    expect(normalizeProtectedAssetFile("./body.svg")).toBeNull();
    expect(normalizeProtectedAssetFile("body.svg")).toBe("body.svg");
    expect(normalizeProtectedAssetFile("nested/body.jpg")).toBe(
      "nested/body.jpg",
    );
    expect(normalizeProtectedAssetFile("clip.mp4")).toBe("clip.mp4");
    expect(normalizeProtectedAssetFile("nested/demo.webm")).toBe(
      "nested/demo.webm",
    );
    expect(normalizeProtectedAssetFile("../secret.png")).toBeNull();
    expect(normalizeProtectedAssetFile("/etc/passwd.png")).toBeNull();
    expect(normalizeProtectedAssetFile("folder//body.png")).toBeNull();
    expect(normalizeProtectedAssetFile("body.txt")).toBeNull();
    expect(normalizeProtectedAssetFile("body.svg\\x")).toBeNull();
  });

  it("maps known image and video extensions to content types", () => {
    expect(getProtectedAssetContentType("cover.svg")).toBe("image/svg+xml");
    expect(getProtectedAssetContentType("nested/body.JPG")).toBe("image/jpeg");
    expect(getProtectedAssetContentType("photo.webp")).toBe("image/webp");
    expect(getProtectedAssetContentType("clip.mp4")).toBe("video/mp4");
    expect(getProtectedAssetContentType("clip.WEBM")).toBe("video/webm");
    expect(getProtectedAssetContentType("clip.ogv")).toBe("video/ogg");
    expect(getProtectedAssetContentType("clip.mov")).toBe("video/quicktime");
    expect(getProtectedAssetContentType("clip.m4v")).toBe("video/x-m4v");
    expect(getProtectedAssetContentType("archive.bin")).toBe(
      "application/octet-stream",
    );
  });

  it("builds encoded media URLs, headers, and placeholder responses", () => {
    expect(
      buildProtectedMediaUrl("post", "protected-demo", "nested/body 1.svg"),
    ).toBe("/media/post/protected-demo/nested/body%201.svg");
    expect(buildProtectedMediaUrl("post", "protected-demo", "clip.mp4")).toBe(
      "/media/post/protected-demo/clip.mp4",
    );
    expect(buildProtectedMediaUrl("gallery", "slug", "../bad.png")).toBeNull();
    expect(resolveProtectedAssetUrl("post", "slug", "./cover.jpg")).toBe(
      "/media/post/slug/cover.jpg",
    );
    expect(resolveProtectedAssetUrl("post", "slug", "./clip.mp4")).toBe(
      "/media/post/slug/clip.mp4",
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
      "Accept-Ranges": "bytes",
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

  it("parses byte ranges for video seeking", () => {
    expect(parseByteRange(null, 10)).toBeNull();
    expect(parseByteRange("bytes=0-3", 10)).toEqual({
      kind: "partial",
      start: 0,
      end: 3,
      offset: 0,
      length: 4,
      total: 10,
    });
    expect(parseByteRange("bytes=5-", 10)).toEqual({
      kind: "partial",
      start: 5,
      end: 9,
      offset: 5,
      length: 5,
      total: 10,
    });
    expect(parseByteRange("bytes=-3", 10)).toEqual({
      kind: "partial",
      start: 7,
      end: 9,
      offset: 7,
      length: 3,
      total: 10,
    });
    expect(parseByteRange("bytes=0-100", 10)).toEqual({
      kind: "partial",
      start: 0,
      end: 9,
      offset: 0,
      length: 10,
      total: 10,
    });
    expect(parseByteRange("bytes=20-30", 10)).toEqual({
      kind: "invalid",
      total: 10,
    });
    expect(parseByteRange("bytes=5-2", 10)).toEqual({
      kind: "invalid",
      total: 10,
    });
    expect(parseByteRange("bytes=0-1,2-3", 10)).toBeNull();
    expect(parseByteRange("items=0-1", 10)).toBeNull();

    const response = protectedMediaRangeNotSatisfiableResponse(10);
    expect(response.status).toBe(416);
    expect(response.headers.get("content-range")).toBe("bytes */10");
    expect(response.headers.get("accept-ranges")).toBe("bytes");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
});
