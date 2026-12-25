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
import { enUS } from "./src/i18n/languages/en-US.ts";
import { jaJP } from "./src/i18n/languages/ja-JP.ts";
import { zhTW } from "./src/i18n/languages/zh-TW.ts";
import pagefindIntegration from "./src/integrations/pagefind.mjs";
import { satteriKatex } from "./src/plugins/satteri-katex.ts";
import { satteriReadingTime } from "./src/plugins/satteri-reading-time.ts";
import { satteriExternalLinks } from "./src/plugins/satteri-external-links.ts";
import { satteriEmailProtection } from "./src/plugins/satteri-email-protection.ts";

const translations = { "en-US": enUS, "ja-JP": jaJP, "zh-TW": zhTW };
const texts = translations[siteLang] ?? enUS;
const site = "https://446256.xyz";
const buildNodeVersion = process.version;

// https://astro.build/config
export default defineConfig({
  site,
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
        cjkFriendlyEmphasis: true,
        gfm: {
          footnotes: {
            label: texts.footnoteLabel,
            backLabel: texts.footnoteBackLabel,
          },
        },
      },
      mdastPlugins: [satteriReadingTime(), satteriKatex],
      hastPlugins: [
        satteriExternalLinks({ siteUrl: site }),
        satteriEmailProtection(),
      ],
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
    define: {
      __BUILD_NODE_VERSION__: JSON.stringify(buildNodeVersion),
    },
    plugins: [tailwindcss()],
  },
});
