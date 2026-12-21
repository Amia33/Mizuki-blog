import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "@astrojs/cloudflare/entrypoints/server" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "mizuki-blog",
    compatibilityDate: "2026-12-16",
    compatibilityFlags: ["global_fetch_strictly_public"],
    entrypoint,
    workersDev: false,
    domains: [
      "446256.xyz",
      { hostname: "preview.446256.xyz", production: false, previews: true },
    ],
    env: {
      ASSETS: bindings.assets(),
      SESSION: bindings.kv({ id: "99f702eac64c427eb2a2a242eb16c3ba" }),
      IMAGES: bindings.images(),
    },
    placement: { mode: "smart" },
    observability: {
      enabled: true,
      issues: { enabled: true },
      logs: { enabled: true, destinations: ["grafana-logs"] },
      traces: { enabled: true, destinations: ["grafana-traces"] },
    },
  },
});
