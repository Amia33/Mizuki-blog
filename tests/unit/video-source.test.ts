import { describe, expect, it } from "vitest";
import {
  isAllowedVideoSource,
  resolveVideoPoster,
  unsupportedVideoSourceMessage,
} from "@utils/video-source";

describe("video source allowlist", () => {
  it("allows local paths, protected media URLs, and R2 hosts only", () => {
    expect(isAllowedVideoSource("/videos/demo.mp4")).toBe(true);
    expect(isAllowedVideoSource("/media/post/protected-demo/clip.mp4")).toBe(
      true,
    );
    expect(isAllowedVideoSource("/_astro/clip.abc123.mp4")).toBe(true);
    expect(isAllowedVideoSource("https://r2.446256.xyz/demo.webm")).toBe(true);
    expect(
      isAllowedVideoSource("https://r2.446256.xyz/video.mp4?download=1"),
    ).toBe(true);
  });

  it("rejects external platforms, other hosts, and non-video paths", () => {
    expect(isAllowedVideoSource("")).toBe(false);
    expect(isAllowedVideoSource("./clip.mp4")).toBe(false);
    expect(isAllowedVideoSource("//cdn.example.com/clip.mp4")).toBe(false);
    expect(isAllowedVideoSource("https://youtube.com/watch?v=abc")).toBe(false);
    expect(isAllowedVideoSource("https://www.youtube.com/embed/abc")).toBe(
      false,
    );
    expect(isAllowedVideoSource("https://example.com/clip.mp4")).toBe(false);
    expect(isAllowedVideoSource("http://r2.446256.xyz/clip.mp4")).toBe(false);
    expect(isAllowedVideoSource("data:video/mp4;base64,AAAA")).toBe(false);
    expect(isAllowedVideoSource("/videos/not-video.txt")).toBe(false);
    expect(
      unsupportedVideoSourceMessage("https://example.com/a.mp4"),
    ).toContain("r2.446256.xyz");
  });

  it("resolves posters from strings or imported image metadata", () => {
    expect(resolveVideoPoster(undefined)).toBeUndefined();
    expect(resolveVideoPoster("")).toBeUndefined();
    expect(resolveVideoPoster("/media/post/demo/poster.webp")).toBe(
      "/media/post/demo/poster.webp",
    );
    expect(resolveVideoPoster("https://r2.446256.xyz/poster.jpg")).toBe(
      "https://r2.446256.xyz/poster.jpg",
    );
    expect(
      resolveVideoPoster({
        src: "/_astro/poster.abc.webp",
        width: 100,
        height: 100,
        format: "webp",
        orientation: undefined,
        attributes: {},
      } as never),
    ).toBe("/_astro/poster.abc.webp");
    expect(() =>
      resolveVideoPoster("https://example.com/poster.jpg"),
    ).toThrowError(/Unsupported poster source/);
  });
});
