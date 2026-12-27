import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const fromRoot = (path: string) =>
  fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": fromRoot("./src"),
      "@components": fromRoot("./src/components"),
      "@layouts": fromRoot("./src/layouts"),
      "@utils": fromRoot("./src/utils"),
      "@i18n": fromRoot("./src/i18n"),
      "@plugins": fromRoot("./src/plugins"),
      "@types": fromRoot("./src/types"),
    },
  },
  test: {
    environment: "node",
    include: ["tests/integration/**/*.test.ts"],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    fileParallelism: false,
  },
});
