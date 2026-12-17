import katex from "katex";
import { fromHtml } from "hast-util-from-html";
import { defineHastPlugin } from "satteri";

type HastLike = {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastLike[];
};

function getClasses(node: HastLike): string[] {
  const value = node.properties?.className;
  if (Array.isArray(value)) return value.map(String);
  if (typeof value === "string") return value.split(/\s+/).filter(Boolean);
  return [];
}

function isMath(node: HastLike): { display: boolean } | null {
  const classes = getClasses(node);
  if (!classes.includes("language-math")) return null;
  return { display: classes.includes("math-display") };
}

function findCodeChild(node: HastLike): HastLike | undefined {
  return node.children?.find(
    (child) => child.type === "element" && child.tagName === "code",
  );
}

function renderKatexTree(value: string, displayMode: boolean) {
  const html = katex.renderToString(value, {
    displayMode,
    throwOnError: false,
    output: "html",
  });
  return fromHtml(html, { fragment: true }).children;
}

export function katexPlugin() {
  return defineHastPlugin({
    name: "satteri-katex",
    options: { position: true },
    element: {
      filter: ["pre", "code"],
      visit(node, ctx) {
        if (node.tagName === "code") {
          const math = isMath(node);
          if (!math || math.display) return;
          const value = ctx.textContent(node).trim();
          const nodes = renderKatexTree(value, false);
          ctx.replaceNode(node as never, nodes as never);
          return;
        }

        if (node.tagName === "pre") {
          const code = findCodeChild(node as unknown as HastLike);
          if (!code || !isMath(code)?.display) return;
          const value = ctx.textContent(code as never).trim();
          const nodes = renderKatexTree(value, true);
          ctx.replaceNode(node, {
            type: "element",
            tagName: "div",
            properties: { className: ["katex-display-container"] },
            children: nodes,
          } as never);
        }
      },
    },
  });
}
