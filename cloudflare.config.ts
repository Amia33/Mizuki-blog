import { bindings, defineConfig } from "cf/config";
import { PROTECTED_ASSETS_BUCKET_NAME } from "./src/constants/protected.ts";
import * as entrypoint from "@astrojs/cloudflare/entrypoints/server" with { type: "cf-worker" };

const SECRET_STORE_ID = "c5b03c1fc22547d0bb1ee70629d4b6dd";

export default defineConfig({
  worker: {
    name: "mizuki-blog",
    compatibilityDate: "2026-12-22",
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
      PROTECTED_ASSETS: bindings.r2({ name: PROTECTED_ASSETS_BUCKET_NAME }),
      AUTH_DB: bindings.d1({ id: "08239fa0-71ab-443c-8250-fc63abc98802" }),
      // Per IP+type+slug: 5 unlock requests per minute.
      UNLOCK_LIMITER: bindings.rateLimit({
        namespace: "2886",
        simple: { limit: 5, period: 60 },
      }),
      AUTH_HMAC_SECRET: bindings.secretsStoreSecret({
        storeId: SECRET_STORE_ID,
        secretName: "AUTH_HMAC_SECRET",
      }),
      VERCEL_VERIFY_URL: bindings.secretsStoreSecret({
        storeId: SECRET_STORE_ID,
        secretName: "VERCEL_VERIFY_URL",
      }),
      VERCEL_VERIFY_HOST: bindings.secretsStoreSecret({
        storeId: SECRET_STORE_ID,
        secretName: "VERCEL_VERIFY_HOST",
      }),
      VERCEL_PROTECTION_BYPASS: bindings.secretsStoreSecret({
        storeId: SECRET_STORE_ID,
        secretName: "VERCEL_PROTECTION_BYPASS",
      }),
      TURNSTILE_SECRET: bindings.secretsStoreSecret({
        storeId: SECRET_STORE_ID,
        secretName: "TURNSTILE_SECRET",
      }),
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
