import { siteConfig } from "@/config";
import type { SiteLang } from "@/types/config";
import type { DateFormatPreset, SiteDateParts } from "@/types/date";

export const TIMEZONE_BY_LANG: Record<SiteLang, string> = {
  "en-US": "UTC",
  "zh-TW": "Asia/Taipei",
  "ja-JP": "Asia/Tokyo",
};

const localePresets: Record<SiteLang, string> = {
  "en-US": "en-US",
  "zh-TW": "zh-TW",
  "ja-JP": "ja-JP",
};

const dateFormatPresets: Record<SiteLang, DateFormatPreset> = {
  "en-US": {
    locale: "en-US",
    options: { year: "numeric", month: "long", day: "numeric" },
  },
  "zh-TW": {
    locale: "zh-TW-u-ca-roc",
    options: {
      era: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    },
  },
  "ja-JP": {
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

export function getSiteTimezone(lang: SiteLang = siteConfig.lang): string {
  return TIMEZONE_BY_LANG[lang] ?? "UTC";
}

export function formatDate(
  date: Date,
  lang: SiteLang = siteConfig.lang,
): string {
  const preset = dateFormatPresets[lang];
  return new Intl.DateTimeFormat(preset.locale, {
    ...preset.options,
    timeZone: getSiteTimezone(lang),
  }).format(date);
}

function getNumericDateParts(
  date: Date,
  options: Intl.DateTimeFormatOptions,
  lang: SiteLang = siteConfig.lang,
): Record<string, string> {
  const parts = new Intl.DateTimeFormat("en-CA", {
    ...options,
    timeZone: getSiteTimezone(lang),
  }).formatToParts(date);
  return Object.fromEntries(parts.map((part) => [part.type, part.value]));
}

export function getDatePartsInTimezone(
  date: Date,
  lang: SiteLang = siteConfig.lang,
): SiteDateParts {
  const values = getNumericDateParts(
    date,
    { year: "numeric", month: "2-digit", day: "2-digit" },
    lang,
  );
  const year = Number(values.year);
  const month = Number(values.month);
  const day = Number(values.day);
  return { year, month, day, key: `${year}-${values.month}-${values.day}` };
}

export function formatDateToYYYYMMDD(
  date: Date,
  lang: SiteLang = siteConfig.lang,
): string {
  return getDatePartsInTimezone(date, lang).key;
}

export function formatMonthDay(
  date: Date,
  lang: SiteLang = siteConfig.lang,
): string {
  const values = getNumericDateParts(
    date,
    { month: "2-digit", day: "2-digit" },
    lang,
  );
  return `${values.month}-${values.day}`;
}

export function formatDateTime(
  date: Date,
  lang: SiteLang = siteConfig.lang,
): string {
  return new Intl.DateTimeFormat(localePresets[lang] ?? "en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
    timeZone: getSiteTimezone(lang),
  }).format(date);
}

export function getYearInSiteTimezone(
  date: Date,
  lang: SiteLang = siteConfig.lang,
): number {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    timeZone: getSiteTimezone(lang),
  }).formatToParts(date);
  return Number(parts.find((part) => part.type === "year")?.value ?? "0");
}
