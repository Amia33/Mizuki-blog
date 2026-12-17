import { defineHastPlugin } from "satteri";

export function autolinkHeadingsPlugin() {
  return defineHastPlugin({
    name: "satteri-autolink-headings",
    element: {
      filter: ["h2", "h3", "h4", "h5", "h6"],
      visit(node, ctx) {
        const id = node.properties?.id;
        if (typeof id !== "string" || id.length === 0) return;

        ctx.appendChild(node, {
          type: "element",
          tagName: "a",
          properties: {
            className: ["anchor"],
            href: `#${id}`,
            ariaHidden: "true",
          },
          children: [
            {
              type: "element",
              tagName: "span",
              properties: {
                className: ["anchor-icon"],
                "data-pagefind-ignore": "true",
              },
              children: [{ type: "text", value: "#" }],
            },
          ],
        } as never);
      },
    },
  });
}
