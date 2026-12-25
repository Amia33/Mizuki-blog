import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { LinkPreset, type NavBarLink } from "@/types/navigation";

export const LinkPresets: Record<LinkPreset, NavBarLink> = {
  [LinkPreset.Home]: {
    name: i18n(I18nKey.home),
    url: "/",
  },
  [LinkPreset.Archive]: {
    name: i18n(I18nKey.archive),
    url: "/archive",
  },
  [LinkPreset.Series]: {
    name: i18n(I18nKey.series),
    url: "/series",
  },
  [LinkPreset.Timeline]: {
    name: i18n(I18nKey.timeline),
    url: "/timeline",
  },
  [LinkPreset.Gallery]: {
    name: i18n(I18nKey.gallery),
    url: "/gallery",
  },
  [LinkPreset.About]: {
    name: i18n(I18nKey.about),
    url: "/about",
  },
};
