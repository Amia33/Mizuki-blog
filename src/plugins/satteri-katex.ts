/**
 * Vendored/adapted from satteri-katex:
 * https://github.com/Ashish-CodeJourney/satteri-plugins/tree/main/packages/satteri-katex
 * by Ashish-CodeJourney, licensed under MIT.
 *
 * It is copied locally instead of installed because the package's weekly
 * download count is below this project's dependency threshold for niche
 * plugins. Requires `features: { math: true }` in the Sätteri config.
 */
import katex from "katex";
import { defineMdastPlugin } from "satteri";

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#x27;",
};

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) => ESCAPES[character] ?? character,
  );
}

function errorSpan(source: string, message: string, color: string): string {
  return (
    `<span class="katex-error" title="${escapeHtml(message)}" ` +
    `style="color:${escapeHtml(color)}">${escapeHtml(source)}</span>`
  );
}

function renderKatex(source: string, displayMode: boolean, errorColor: string) {
  try {
    return {
      raw: katex.renderToString(source, {
        displayMode,
        throwOnError: true,
      }),
      mdxExpressions: false as const,
    };
  } catch (error) {
    return {
      raw: errorSpan(source, String(error), errorColor),
      mdxExpressions: false as const,
    };
  }
}

export const satteriKatex = defineMdastPlugin({
  name: "satteri-katex",
  math: (node) => renderKatex(node.value, true, "#cc0000"),
  inlineMath: (node) => renderKatex(node.value, false, "#cc0000"),
});
