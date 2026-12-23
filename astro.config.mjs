// @ts-check

import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import { defineConfig, fontProviders } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import tailwindcss from "@tailwindcss/vite";
import expressiveCode from "astro-expressive-code";
import icon from "astro-icon";
import { satteri } from "@astrojs/markdown-satteri";
import { siteLang } from "./src/constants/site.ts";
import { en } from "./src/i18n/languages/en.ts";
import { ja_JP } from "./src/i18n/languages/ja_JP.ts";
import { zh_TW } from "./src/i18n/languages/zh_TW.ts";
import pagefindIntegration from "./src/integrations/pagefind.mjs";
import { satteriKatex } from "./src/plugins/satteri-katex.ts";
import { satteriReadingTime } from "./src/plugins/satteri-reading-time.ts";

const translations = { en, ja_JP, zh_TW };
const texts = translations[siteLang] ?? en;

// https://astro.build/config
export default defineConfig({
  site: "https://446256.xyz",
  integrations: [
    expressiveCode(),
    mdx(),
    sitemap(),
    icon({
      include: {
        lucide: ["*"],
      },
    }),
    pagefindIntegration(),
  ],
  markdown: {
    processor: satteri({
      features: {
        math: true,
        gfm: {
          cjkFriendlyEmphasis: true,
          footnotes: {
            label: texts.footnoteLabel,
            backLabel: texts.footnoteBackLabel,
          },
        },
      },
      mdastPlugins: [satteriReadingTime(), satteriKatex],
    }),
  },
  image: {
    domains: ["r2.446256.xyz"],
  },
  fonts: [
    {
      provider: fontProviders.fontsource(),
      name: "LXGW WenKai TC",
      cssVariable: "--font-wenkai",
      weights: [300, 400, 700],
      styles: ["normal"],
      subsets: ["latin", "chinese-traditional"],
      fallbacks: ["serif"],
    },
    {
      provider: fontProviders.fontsource(),
      name: "LXGW WenKai Mono TC",
      cssVariable: "--font-wenkai-mono",
      weights: [300, 400, 700],
      styles: ["normal"],
      subsets: ["latin", "chinese-traditional"],
      fallbacks: ["monospace"],
    },
  ],
  adapter: cloudflare(),
  vite: {
    plugins: [tailwindcss()],
  },
});
