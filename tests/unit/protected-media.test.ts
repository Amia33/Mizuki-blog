import { describe, expect, it } from "vitest";
import {
  getProtectedAssetContentType,
  normalizeProtectedAssetFile,
} from "@utils/protected-asset-data";
import {
  buildProtectedMediaUrl,
  getProtectedMediaPlaceholderWebp,
  parseByteRange,
  protectedMediaHeaders,
  protectedMediaPlaceholderResponse,
  protectedMediaRangeNotSatisfiableResponse,
  resolveProtectedAssetUrl,
} from "@utils/protected-media";

describe("protected asset helpers", () => {
  it("normalizes safe relative image and video paths only", () => {
    expect(normalizeProtectedAssetFile("./body.webp")).toBeNull();
    expect(normalizeProtectedAssetFile("body.webp")).toBe("body.webp");
    expect(normalizeProtectedAssetFile("body.svg")).toBeNull();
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
    expect(getProtectedAssetContentType("cover.svg")).toBe(
      "application/octet-stream",
    );
    expect(getProtectedAssetContentType("cover.webp")).toBe("image/webp");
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
      buildProtectedMediaUrl("post", "protected-demo", "nested/body 1.webp"),
    ).toBe("/media/post/protected-demo/nested/body%201.webp");
    expect(buildProtectedMediaUrl("post", "protected-demo", "clip.mp4")).toBe(
      "/media/post/protected-demo/clip.mp4",
    );
    expect(
      buildProtectedMediaUrl("post", "protected-demo", "body.svg"),
    ).toBeNull();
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

    const headers = protectedMediaHeaders("image/webp");
    expect(headers).toMatchObject({
      "Content-Type": "image/webp",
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
    expect(placeholder.headers.get("content-type")).toBe("image/webp");
    expect(placeholder.headers.get("content-disposition")).toBe("inline");
    expect(placeholder.headers.get("cache-control")).toBe("no-store");
    expect(placeholder.headers.get("vary")).toBe("Cookie");
    expect(placeholder.headers.get("x-robots-tag")).toBe(
      "noindex, nofollow, noarchive",
    );
    expect(placeholder.headers.get("x-content-type-options")).toBe("nosniff");
    const bytes = getProtectedMediaPlaceholderWebp();
    expect(new TextDecoder().decode(bytes.slice(0, 4))).toBe("RIFF");
    expect(new TextDecoder().decode(bytes.slice(8, 12))).toBe("WEBP");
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
