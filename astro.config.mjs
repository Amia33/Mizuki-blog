// @ts-check
import { defineConfig, fontProviders } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import expressiveCode from "astro-expressive-code";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import { satteri } from "@astrojs/markdown-satteri";

// https://astro.build/config
export default defineConfig({
  site: "https://446256.xyz",
  trailingSlash: "never",
  adapter: cloudflare(),
  integrations: [expressiveCode(), mdx(), sitemap()],
  vite: {
    plugins: [tailwindcss()],
  },
  session: {
    cookie: { sameSite: "strict" },
    ttl: 86400,
  },
  image: {
    domains: ["oss.446256.xyz"],
  },
  markdown: {
    processor: satteri({
      features: {
        gfm: {
          footnotes: {
            label: "Notes de bas de page",
            backContent: "↑",
            backLabel: "Retour à la référence {reference}",
          },
        },
        math: true,
        smartPunctuation: true,
      },
    }),
  },
  fonts: [
    {
      provider: fontProviders.fontsource(),
      name: "LXGW WenKai TC",
      cssVariable: "--font-wenkai",
      weights: [400, 700],
      styles: ["normal"],
    },
  ],
});
