import { describe, expect, it } from "vitest";
import {
  getDir,
  getPostUrlBySlug,
  getTagUrl,
  isActivePath,
  normalizePath,
  url,
} from "@utils/url-utils";

describe("url utilities", () => {
  it("normalizes paths and builds site URLs", () => {
    expect(normalizePath("")).toBe("/");
    expect(normalizePath("/posts//foo///")).toBe("/posts/foo");
    expect(normalizePath("/posts/foo/?a=1&b=2")).toBe("/posts/foo?a=1&b=2");
    expect(url("/posts/foo")).toBe("/posts/foo");
    expect(url("posts//foo/")).toBe("/posts/foo");
    expect(getPostUrlBySlug("protected-demo")).toBe("/posts/protected-demo");
    expect(getTagUrl("secret tag")).toBe("/archive?tag=secret%20tag");
  });

  it("detects active paths and directories", () => {
    expect(isActivePath("/", "/")).toBe(true);
    expect(isActivePath("/", "/posts")).toBe(false);
    expect(isActivePath("/posts", "/posts/foo")).toBe(true);
    expect(isActivePath("/tags", "/posts/tags")).toBe(false);
    expect(getDir("/posts/foo")).toBe("/posts/");
    expect(getDir("foo")).toBe("/");
  });
});
