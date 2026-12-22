import type { SiteLang } from "@/types/config";
import type { DateFormatPreset } from "@/types/date";

const localePresets: Record<SiteLang, string> = {
  en: "en-US",
  zh_TW: "zh-TW",
  ja_JP: "ja-JP",
};

const dateFormatPresets: Record<SiteLang, DateFormatPreset> = {
  en: {
    locale: "en-US",
    options: { year: "numeric", month: "long", day: "numeric" },
  },
  zh_TW: {
    locale: "zh-TW-u-ca-roc",
    options: {
      era: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    },
  },
  ja_JP: {
    locale: "ja-JP-u-ca-japanese",
    options: {
      era: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    },
  },
};

export function getLocale(lang: SiteLang): string {
  return localePresets[lang] ?? "en-US";
}

export function formatDate(date: Date, lang: SiteLang): string {
  const preset = dateFormatPresets[lang];
  return new Intl.DateTimeFormat(preset.locale, preset.options).format(date);
}

export function formatDateToYYYYMMDD(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatMonthDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${month}-${day}`;
}
