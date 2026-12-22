import { execFile } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export default function pagefindIntegration() {
  let root = process.cwd();

  return {
    name: "mizuki-pagefind",
    hooks: {
      "astro:config:done": ({ config }) => {
        root = fileURLToPath(config.root);
      },
      "astro:build:done": async ({ dir, logger }) => {
        const siteDir = fileURLToPath(dir);
        const bin = path.resolve(
          root,
          "node_modules",
          ".bin",
          process.platform === "win32" ? "pagefind.cmd" : "pagefind",
        );

        logger.info(
          `Running Pagefind on ${path.relative(root, siteDir) || siteDir}`,
        );

        try {
          const { stdout, stderr } = await execFileAsync(
            bin,
            ["--site", siteDir],
            {
              cwd: root,
              maxBuffer: 10 * 1024 * 1024,
            },
          );
          if (stderr.trim()) logger.warn(stderr.trim());
          if (stdout.trim()) logger.info(stdout.trim());
        } catch (error) {
          logger.error(
            `Pagefind failed: ${error instanceof Error ? error.message : String(error)}`,
          );
          throw error;
        }
      },
    },
  };
}
