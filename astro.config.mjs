// @ts-check
import { defineConfig, fontProviders } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import expressiveCode from "astro-expressive-code";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import icon from "astro-icon";
import tailwindcss from "@tailwindcss/vite";
import { satteri, satteriHeadingIdsPlugin } from "@astrojs/markdown-satteri";
import { pluginCollapsibleSections } from "@expressive-code/plugin-collapsible-sections";
import { pluginLineNumbers } from "@expressive-code/plugin-line-numbers";
import { expressiveCodeConfig } from "./src/siteconfig/expressive-code.ts";
import { siteConfig } from "./src/siteconfig/site.ts";
import { pluginLanguageBadge } from "./src/plugins/expressive-code/language-badge.ts";
import { pluginCustomCopyButton } from "./src/plugins/expressive-code/custom-copy-button.ts";
import { katexPlugin } from "./src/plugins/satteri/katex.ts";
import { autolinkHeadingsPlugin } from "./src/plugins/satteri/autolink-headings.ts";
import { pagefindIntegration } from "./src/integrations/pagefind.ts";

// https://astro.build/config
export default defineConfig({
  site: siteConfig.siteUrl,
  trailingSlash: "never",
  adapter: cloudflare(),
  integrations: [
    expressiveCode({
      themes: [expressiveCodeConfig.theme, expressiveCodeConfig.theme],
      plugins: [
        pluginCollapsibleSections(),
        pluginLineNumbers(),
        pluginLanguageBadge(),
        pluginCustomCopyButton(),
      ],
      defaultProps: {
        wrap: true,
        overridesByLang: {
          shellsession: {
            showLineNumbers: false,
          },
        },
      },
      styleOverrides: {
        codeBackground: "var(--codeblock-bg)",
        borderRadius: "0.75rem",
        borderColor: "none",
        codeFontSize: "0.875rem",
        codeFontFamily: "var(--font-mono)",
        codeLineHeight: "1.5rem",
        frames: {
          editorBackground: "var(--codeblock-bg)",
          terminalBackground: "var(--codeblock-bg)",
          terminalTitlebarBackground: "var(--codeblock-topbar-bg)",
          editorTabBarBackground: "var(--codeblock-topbar-bg)",
          editorActiveTabBackground: "none",
          editorActiveTabIndicatorBottomColor: "var(--color-primary)",
          editorActiveTabIndicatorTopColor: "none",
          editorTabBarBorderBottomColor: "var(--codeblock-topbar-bg)",
          terminalTitlebarBorderBottomColor: "none",
        },
      },
      frames: {
        showCopyToClipboardButton: false,
      },
    }),
    icon({
      include: {
        "material-symbols": ["*"],
        "fa6-solid": ["*"],
        "fa6-regular": ["*"],
        "fa6-brands": ["*"],
      },
    }),
    mdx(),
    sitemap(),
    pagefindIntegration(),
  ],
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
      hastPlugins: [
        satteriHeadingIdsPlugin(),
        katexPlugin(),
        autolinkHeadingsPlugin(),
      ],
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
