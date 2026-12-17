import { siteConfig } from "@siteconfig/site";
import type I18nKey from "./i18nKey";
import en from "./en";

export type Translation = {
  [K in I18nKey]: string;
};

const dictionaries: Record<string, Translation> = {
  en,
};

export function i18n(key: I18nKey): string {
  return dictionaries[siteConfig.lang]?.[key] ?? en[key];
}
