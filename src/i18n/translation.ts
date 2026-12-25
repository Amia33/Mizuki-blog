import { siteConfig } from "@/config";
import type { I18nVars, Translation } from "@/types/i18n";
import type I18nKey from "./i18nKey";
import { enUS } from "./languages/en-US";
import { jaJP } from "./languages/ja-JP";
import { zhTW } from "./languages/zh-TW";

const defaultTranslation = enUS;

const map: Record<string, Translation> = {
  "en-us": enUS,
  "zh-tw": zhTW,
  "ja-jp": jaJP,
};

export function getTranslation(lang: string): Translation {
  return map[lang.toLowerCase()] || defaultTranslation;
}

export function i18n(key: I18nKey, vars?: I18nVars): string {
  const lang = siteConfig.lang;
  let text = getTranslation(lang)[key] ?? key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }
  return text;
}
