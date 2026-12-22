/**
 * Vendored/adapted from @xsynaptic/satteri-reading-time:
 * https://github.com/xsynaptic/astro-lab/tree/main/packages/satteri-reading-time
 * by Alexander Synaptic, licensed under MIT.
 *
 * Word counting uses the vendored @xsynaptic/word-count in ./word-count,
 * itself derived from alfaaz (https://github.com/thecodrr/alfaaz) by Abdullah Atta, MIT.
 *
 * Copied locally instead of installed because these packages are below this
 * project's dependency threshold for niche plugins. Writes `words` and
 * `minutes` to Astro frontmatter to match this blog's existing contract.
 */
import type { Data, MdastPluginDefinition } from "satteri";
import { defineMdastPlugin } from "satteri";
import { countWordsBreakdown } from "./word-count";

export type ReadingTimeOptions = {
  countCodeBlocks?: boolean;
  latinWpm?: number;
  scriptCharPerMinute?: number;
};

const DEFAULT_OPTIONS: Required<ReadingTimeOptions> = {
  countCodeBlocks: false,
  latinWpm: 200,
  scriptCharPerMinute: 300,
};

function resolveOptions(
  options?: null | Readonly<ReadingTimeOptions>,
): Required<ReadingTimeOptions> {
  return {
    countCodeBlocks:
      options?.countCodeBlocks ?? DEFAULT_OPTIONS.countCodeBlocks,
    latinWpm: options?.latinWpm ?? DEFAULT_OPTIONS.latinWpm,
    scriptCharPerMinute:
      options?.scriptCharPerMinute ?? DEFAULT_OPTIONS.scriptCharPerMinute,
  };
}

export function satteriReadingTime(
  options?: null | Readonly<ReadingTimeOptions>,
) {
  const settings = resolveOptions(options);

  // Factory form: Sätteri calls it once per document so codeWords resets per file
  return (): MdastPluginDefinition => {
    let codeWords = 0;

    const definition: MdastPluginDefinition = {
      after(root, context) {
        const text = context.textContent(root, {
          includeHtml: false,
          includeImageAlt: false,
        });
        const { scriptChars, words } = countWordsBreakdown(text);

        if (words === 0 && scriptChars === 0 && codeWords === 0) return;

        const minutes = Math.ceil(
          (words + codeWords) / settings.latinWpm +
            scriptChars / settings.scriptCharPerMinute,
        );

        const target = resolveTarget(context.data);
        target.words = words + scriptChars + codeWords;
        target.minutes = minutes;
      },
      name: "satteri-reading-time",
    };

    // textContent omits fenced code, so count it here when enabled
    if (settings.countCodeBlocks) {
      definition.code = (node) => {
        codeWords += countWordsBreakdown(node.value).total;
      };
    }

    return defineMdastPlugin(definition);
  };
}

// Under Astro the target is data.astro.frontmatter; standalone, fall back to the data bag itself
function resolveTarget(data: Data): Record<string, unknown> {
  const astro = data.astro;
  if (astro !== null && typeof astro === "object" && "frontmatter" in astro) {
    const { frontmatter } = astro;
    if (frontmatter !== null && typeof frontmatter === "object") {
      return frontmatter as Record<string, unknown>;
    }
  }
  return data;
}
