import type { AstroIntegration } from "astro";
import * as pagefind from "pagefind";
import path from "node:path";
import { fileURLToPath } from "node:url";

const EXCLUDE_SELECTORS = [
  "span.katex",
  "span.katex-display",
  "[data-pagefind-ignore]",
  ".search-panel",
  "#search-panel",
];

export function pagefindIntegration(): AstroIntegration {
  return {
    name: "pagefind",
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        const outputDir = fileURLToPath(dir);
        logger.info(`Building Pagefind index for ${outputDir}`);

        const { index, errors } = await pagefind.createIndex({
          excludeSelectors: EXCLUDE_SELECTORS,
        });
        if (!index) {
          throw new Error(
            `Pagefind failed to create index: ${errors.join("; ")}`,
          );
        }

        const added = await index.addDirectory({ path: outputDir });
        if (added.errors.length > 0) {
          throw new Error(
            `Pagefind indexing failed: ${added.errors.join("; ")}`,
          );
        }

        const written = await index.writeFiles({
          outputPath: path.join(outputDir, "pagefind"),
        });
        if (written.errors.length > 0) {
          throw new Error(
            `Pagefind write failed: ${written.errors.join("; ")}`,
          );
        }

        logger.info(`Pagefind indexed ${added.page_count} pages`);
        await pagefind.close();
      },
    },
  };
}
