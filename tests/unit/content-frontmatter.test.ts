import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { readScanFrontmatter } from "@utils/content-frontmatter";
import { scanContent } from "../../src/integrations/protected-assets-scan.mjs";

const options = {
  collection: "post" as const,
  folderName: "folder-name",
  filePath: "/content/src/content/posts/folder-name/index.mdx",
};

describe("scan frontmatter parsing", () => {
  it("parses commented protected boolean and YAML comments", () => {
    const result = readScanFrontmatter(
      '---\nprotected: true # keep private\nslug: "demo-post"\ndraft: false\n---\nbody',
      options,
    );
    expect(result).toEqual({
      slug: "demo-post",
      isProtected: true,
      isDraft: false,
    });
  });

  it("parses frontmatter with a leading UTF-8 BOM", () => {
    const result = readScanFrontmatter(
      "\uFEFF---\nprotected: true\nslug: demo-post\n---\nbody",
      options,
    );
    expect(result).toEqual({
      slug: "demo-post",
      isProtected: true,
      isDraft: true,
    });
  });

  it("falls back to the folder name and validates it", () => {
    expect(
      readScanFrontmatter("---\nprotected: false\n---\n", options),
    ).toEqual({
      slug: "folder-name",
      isProtected: false,
      isDraft: true,
    });
    expect(
      readScanFrontmatter("---\nprotected: false\ndraft: false\n---\n", {
        ...options,
        collection: "gallery",
      }),
    ).toEqual({
      slug: "folder-name",
      isProtected: false,
      isDraft: false,
    });
    expect(
      readScanFrontmatter("---\nprotected: false\n---\n", {
        ...options,
        collection: "gallery",
      }),
    ).toEqual({
      slug: "folder-name",
      isProtected: false,
      isDraft: false,
    });
    expect(() =>
      readScanFrontmatter("---\nprotected: false\n---\n", {
        ...options,
        folderName: "Bad Folder",
      }),
    ).toThrow(options.filePath);
    expect(() =>
      readScanFrontmatter(
        "---\nprotected: false\nslug: Bad_Slug\n---\n",
        options,
      ),
    ).toThrow(options.filePath);
  });

  it("fails closed on malformed, missing, or non-boolean frontmatter", () => {
    expect(() =>
      readScanFrontmatter("---\nprotected: [unterminated\n---\n", options),
    ).toThrow(options.filePath);
    expect(() =>
      readScanFrontmatter("# no frontmatter\nbody", options),
    ).toThrow(options.filePath);
    expect(() =>
      readScanFrontmatter("----\nprotected: true\n---\n", options),
    ).toThrow(options.filePath);
    expect(() =>
      readScanFrontmatter("---\nprotected: true\nbody", options),
    ).toThrow(options.filePath);
    expect(() =>
      readScanFrontmatter('---\nprotected: "true"\n---\n', options),
    ).toThrow(options.filePath);
    expect(() =>
      readScanFrontmatter("---\nprotected: null\n---\n", options),
    ).toThrow(options.filePath);
  });

  it("propagates frontmatter errors from scanContent instead of treating as public", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "mizuki-fm-"));
    try {
      const target = path.join(root, "src/content/posts/broken/index.mdx");
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, '---\nprotected: "true"\n---\n');
      fs.writeFileSync(
        path.join(root, "src/content/posts/broken/cover.webp"),
        "image",
      );
      expect(() => scanContent(root)).toThrow(target);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});
