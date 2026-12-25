import { defineEcConfig, pluginFramesTexts } from "astro-expressive-code";
import { pluginCollapsibleSections } from "@expressive-code/plugin-collapsible-sections";
import { pluginLineNumbers } from "@expressive-code/plugin-line-numbers";
import { siteLang } from "./src/constants/site.ts";
import { enUS } from "./src/i18n/languages/en-US.ts";
import { jaJP } from "./src/i18n/languages/ja-JP.ts";
import { zhTW } from "./src/i18n/languages/zh-TW.ts";

const translations = { "en-US": enUS, "ja-JP": jaJP, "zh-TW": zhTW };
const texts = translations[siteLang] ?? enUS;

pluginFramesTexts.overrideTexts(undefined, {
  copyButtonCopied: texts.copyButtonCopied,
  copyButtonTooltip: texts.copyButtonTooltip,
});

export default defineEcConfig({
  themes: ["github-light", "github-dark"],
  defaultLocale: siteLang,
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
