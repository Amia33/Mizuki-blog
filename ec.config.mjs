import { defineEcConfig, pluginFramesTexts } from "astro-expressive-code";
import { pluginCollapsibleSections } from "@expressive-code/plugin-collapsible-sections";
import { pluginLineNumbers } from "@expressive-code/plugin-line-numbers";
import { siteLang } from "./src/constants/site.ts";
import { en } from "./src/i18n/languages/en.ts";
import { ja_JP } from "./src/i18n/languages/ja_JP.ts";
import { zh_TW } from "./src/i18n/languages/zh_TW.ts";

const translations = { en, ja_JP, zh_TW };
const texts = translations[siteLang] ?? en;

pluginFramesTexts.overrideTexts(undefined, {
  copyButtonCopied: texts.copyButtonCopied,
  copyButtonTooltip: texts.copyButtonTooltip,
});

export default defineEcConfig({
  themes: ["github-light", "github-dark"],
  defaultLocale: siteLang.replace("_", "-"),
  useDarkModeMediaQuery: false,
  themeCssSelector: (theme) =>
    theme.name.includes("light")
      ? "[data-theme='light']"
      : "[data-theme='dark']",
  plugins: [pluginCollapsibleSections(), pluginLineNumbers()],
  defaultProps: {
    wrap: true,
    overridesByLang: {
      shellsession: {
        showLineNumbers: false,
      },
    },
  },
  styleOverrides: {
    codeBackground: "var(--color-base-200)",
    codeFontFamily: "var(--font-wenkai-mono), monospace",
    uiFontFamily: "var(--font-wenkai), sans-serif",
    borderRadius: "var(--radius-box)",
    borderColor: "none",
    codeFontSize: "0.875rem",
    codeLineHeight: "1.6",
    frames: {
      editorBackground: "var(--color-base-200)",
      terminalBackground: "var(--color-base-200)",
      terminalTitlebarBackground: "var(--color-base-300)",
      editorTabBarBackground: "var(--color-base-300)",
      editorActiveTabBackground: "none",
      editorActiveTabIndicatorBottomColor: "var(--color-primary)",
      editorActiveTabIndicatorTopColor: "none",
      editorTabBarBorderBottomColor: "var(--color-base-300)",
      terminalTitlebarBorderBottomColor: "none",
    },
  },
});
