// @ts-check

import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import { defineConfig, fontProviders } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import tailwindcss from "@tailwindcss/vite";
import expressiveCode from "astro-expressive-code";

// https://astro.build/config
export default defineConfig({
  site: "https://446256.xyz",
  integrations: [expressiveCode(), mdx(), sitemap()],
  fonts: [
    {
      provider: fontProviders.fontsource(),
      name: "LXGW WenKai TC",
      cssVariable: "--font-wenkai",
    },
    {
      provider: fontProviders.fontsource(),
      name: "LXGW WenKai Mono TC",
      cssVariable: "--font-wenkai-mono",
    },
  ],
  adapter: cloudflare(),
  vite: {
    plugins: [tailwindcss()],
  },
});
