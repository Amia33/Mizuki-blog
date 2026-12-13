import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "@astrojs/cloudflare/entrypoints/server" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "mizuki-blog",
    compatibilityDate: "2026-12-10",
    entrypoint,
    assets: {
      notFoundHandling: "404-page",
    },
    compatibilityFlags: ["global_fetch_strictly_public"],
    domains: [
      "446256.xyz",
      { hostname: "git.446256.xyz", production: false, previews: true },
    ],
    observability: {
      enabled: true,
      logs: { enabled: true, destinations: ["grafana-logs"] },
      traces: { enabled: true, destinations: ["grafana-traces"] },
      issues: { enabled: true },
    },
    placement: {
      mode: "smart",
    },
    workersDev: false,
    env: {
      DB: bindings.d1({
        name: "mizuki-blog",
        id: "0cb7487d-ad12-4818-9a76-67d33b105f4f",
      }),
      SESSION: bindings.kv({
        id: "61124610b64542c681beaa8ab1406f30",
      }),
      IMAGES: bindings.images({}),
      ASSETS: bindings.assets(),
    },
  },
});
