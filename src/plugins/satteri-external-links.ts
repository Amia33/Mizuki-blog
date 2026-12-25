import { defineHastPlugin } from "satteri";

export type ExternalLinksOptions = {
  siteUrl?: string;
};

export function satteriExternalLinks(options: ExternalLinksOptions = {}) {
  let siteHost = "";
  try {
    siteHost = new URL(options.siteUrl ?? "").host;
  } catch {
    siteHost = "";
  }

  return defineHastPlugin({
    name: "satteri-external-links",
    element: {
      filter: ["a"],
      visit(node, ctx) {
        const href = node.properties?.href;
        if (typeof href !== "string") return;
        if (!href.startsWith("http://") && !href.startsWith("https://")) {
          return;
        }
        if (siteHost) {
          try {
            if (new URL(href).host === siteHost) return;
          } catch {
            return;
          }
        }
        ctx.setProperty(node, "target", "_blank");
        ctx.setProperty(node, "rel", "noopener noreferrer");
      },
    },
  });
}
