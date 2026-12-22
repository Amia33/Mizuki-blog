import { siteConfig } from "@/config";
import type { I18nVars, Translation } from "@/types/i18n";
import type I18nKey from "./i18nKey";
import { en } from "./languages/en";
import { ja_JP } from "./languages/ja_JP";
import { zh_TW } from "./languages/zh_TW";

const defaultTranslation = en;

const map: Record<string, Translation> = {
  en: en,
  en_us: en,
  en_gb: en,
  zh_tw: zh_TW,
  "zh-tw": zh_TW,
  zh_tw_pro: zh_TW,
  ja_jp: ja_JP,
  "ja-jp": ja_JP,
  ja: ja_JP,
};

export function getTranslation(lang: string): Translation {
  return map[lang.toLowerCase()] || defaultTranslation;
}

export function i18n(key: I18nKey, vars?: I18nVars): string {
  const lang = siteConfig.lang || "en";
  let text = getTranslation(lang)[key] ?? key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }
  return text;
}
