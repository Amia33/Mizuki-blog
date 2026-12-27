import { defineMdastPlugin } from "satteri";
import { normalizeProtectedAssetFile } from "@utils/protected-asset-data";

type ProtectedAstroData = {
  astro?: {
    collection?: unknown;
    frontmatter?: Record<string, unknown>;
  };
};

function getProtectedTarget(
  data: unknown,
): { type: "post" | "gallery"; slug: string } | null {
  const astro = (data as ProtectedAstroData | undefined)?.astro;
  const frontmatter = astro?.frontmatter;
  if (!frontmatter || frontmatter.protected !== true) return null;
  if (typeof frontmatter.slug !== "string" || !frontmatter.slug) return null;
  const collection =
    typeof astro?.collection === "string" ? astro.collection : "";
  const type: "post" | "gallery" =
    collection === "gallery"
      ? "gallery"
      : collection === "posts"
        ? "post"
        : "published" in frontmatter
          ? "post"
          : "gallery";
  return { type, slug: frontmatter.slug };
}

export const satteriProtectedImages = defineMdastPlugin({
  name: "satteri-protected-images",
  image(node, ctx) {
    const target = getProtectedTarget(ctx.data);
    if (!target || typeof node.url !== "string") return;
    const raw = node.url.trim();
    if (
      !raw ||
      raw.startsWith("/") ||
      raw.startsWith("#") ||
      /^(?:https?:)?\/\//i.test(raw) ||
      raw.startsWith("data:")
    ) {
      return;
    }
    const normalizedRef = raw.replace(/^\.\//, "");
    const file = normalizeProtectedAssetFile(normalizedRef);
    if (!file) return;
    const encodedFile = file
      .split("/")
      .map((segment) => encodeURIComponent(segment))
      .join("/");
    ctx.setField(
      node,
      "url",
      `/media/${target.type}/${encodeURIComponent(target.slug)}/${encodedFile}`,
    );
  },
});
