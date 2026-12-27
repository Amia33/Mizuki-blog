import { fileURLToPath } from "node:url";
import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

const fromRoot = (path: string) =>
  fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  plugins: [cloudflareTest({ config: true })],
  resolve: {
    alias: {
      "@": fromRoot("./src"),
      "@utils": fromRoot("./src/utils"),
      "@i18n": fromRoot("./src/i18n"),
      "@types": fromRoot("./src/types"),
    },
  },
  test: {
    include: ["tests/workers/**/*.test.ts"],
  },
});
