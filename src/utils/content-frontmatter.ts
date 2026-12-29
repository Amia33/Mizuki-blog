import matter from "gray-matter";
import { z } from "zod";

export const contentSlugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

const FRONTMATTER_PATTERN = /^---\r?\n(?:[\s\S]*?\r?\n)?---(?:\r?\n|$)/;

const scanFrontmatterSchema = z
  .object({
    slug: contentSlugSchema.optional(),
    protected: z.boolean().default(false),
    draft: z.boolean().optional(),
  })
  .passthrough();

export type ScanCollection = "post" | "gallery";

export type ScanFrontmatter = {
  slug: string;
  isProtected: boolean;
  isDraft: boolean;
};

export function readScanFrontmatter(
  raw: string,
  options: {
    collection: ScanCollection;
    folderName: string;
    filePath: string;
  },
): ScanFrontmatter {
  const { collection, folderName, filePath } = options;
  const source = raw.replace(/^\uFEFF/, "");
  if (!matter.test(source) || !FRONTMATTER_PATTERN.test(source)) {
    throw new Error(`Missing or malformed frontmatter in ${filePath}`);
  }

  let data: unknown;
  try {
    data = matter(source, { excerpt: false }).data;
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Invalid YAML frontmatter in ${filePath}: ${detail}`, {
      cause: error,
    });
  }

  const parsed = scanFrontmatterSchema.safeParse(data);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map(
        (issue) => `${issue.path.join(".") || "frontmatter"}: ${issue.message}`,
      )
      .join("; ");
    throw new Error(`Invalid frontmatter in ${filePath}: ${issues}`);
  }

  const slugResult = contentSlugSchema.safeParse(
    parsed.data.slug ?? folderName,
  );
  if (!slugResult.success) {
    throw new Error(
      `Invalid slug in ${filePath}: ${JSON.stringify(parsed.data.slug ?? folderName)}`,
    );
  }

  return {
    slug: slugResult.data,
    isProtected: parsed.data.protected,
    isDraft: parsed.data.draft ?? collection === "post",
  };
}
