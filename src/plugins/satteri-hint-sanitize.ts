import { defineHastPlugin } from "satteri";

const ALLOWED_ELEMENTS = new Set([
  "p",
  "br",
  "strong",
  "em",
  "del",
  "code",
  "pre",
  "blockquote",
  "ul",
  "ol",
  "li",
  "a",
  "hr",
]);

const DROP_CONTENT_ELEMENTS = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "svg",
  "math",
  "template",
  "noscript",
  "link",
  "meta",
  "form",
  "input",
  "button",
  "textarea",
  "select",
  "option",
  "video",
  "audio",
  "canvas",
  "source",
  "track",
]);

type HastPropertyValue =
  string | number | boolean | (string | number)[] | null | undefined;

const SAFE_LINK_PATTERN = /^(?:https?:\/\/|mailto:|\/(?!\/))/i;

export function satteriHintSanitize() {
  return defineHastPlugin({
    name: "mizuki-hint-sanitize",
    raw(node, ctx) {
      ctx.removeNode(node);
    },
    comment(node, ctx) {
      ctx.removeNode(node);
    },
    element: {
      filter: [],
      visit(node, ctx) {
        const tagName = node.tagName.toLowerCase();
        if (!ALLOWED_ELEMENTS.has(tagName)) {
          if (DROP_CONTENT_ELEMENTS.has(tagName)) {
            ctx.removeNode(node);
            return;
          }
          const text = ctx.textContent(node);
          if (text) {
            ctx.replaceNode(node, { type: "text", value: text });
          } else {
            ctx.removeNode(node);
          }
          return;
        }

        const next: Record<string, HastPropertyValue> = {};
        const entries = Object.entries(node.properties ?? {}) as [
          string,
          HastPropertyValue,
        ][];
        for (const [key, value] of entries) {
          if (key.toLowerCase().startsWith("on")) continue;
          next[key] = value;
        }
        if (tagName === "a") {
          const href = next.href;
          if (typeof href !== "string" || !SAFE_LINK_PATTERN.test(href)) {
            next.href = "#";
          } else if (/^https?:\/\//i.test(href)) {
            next.rel = "noopener noreferrer";
          }
        }
        ctx.setField(node, "properties", next);
      },
    },
  });
}
