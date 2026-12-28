import {
  PROTECTED_PLACEHOLDER_COVER,
  PROTECTED_SESSION_TTL_SECONDS,
} from "./constants/protected";
import type { ProtectedContentConfig } from "./types/config";
import avatar from "./assets/avatar.webp";
import banner from "./assets/banner.webp";
import { siteLang } from "./constants/site";
import type { AnnouncementConfig } from "./types/announcement";
import type {
  AnalyticsConfig,
  ProfileConfig,
  SiteConfig,
  WeatherConfig,
} from "./types/config";
import { LinkPreset, type NavBarConfig } from "./types/navigation";
import type { SidebarLayoutConfig } from "./types/sidebar";
import type { TimelineConfig } from "./types/timeline";

export const siteConfig: SiteConfig = {
  title: "Mizuki Blog",
  subtitle: "重なる想いと過去",
  description:
    "Refreshed astro framework blog theme derived from saicaca/fuwari",
  lang: siteLang,
  pageSize: 8,
  banner: {
    enable: true,
    src: banner,
    position: "center",
    waves: true,
  },
  toc: {
    enable: true,
    depth: 3,
  },
  post: {
    showLastModified: true,
    outdatedThresholdDays: 30,
  },
  categoryBar: true,
  siteStartDate: "2025-01-01T00:00:00Z",
  analytics: {},
};

export const navBarConfig: NavBarConfig = {
  links: [
    LinkPreset.Home,
    LinkPreset.Archive,
    LinkPreset.Series,
    LinkPreset.Timeline,
    LinkPreset.Gallery,
    LinkPreset.About,
    {
      name: "Source Code",
      url: "https://github.com/Amia33/Mizuki-blog",
      external: true,
    },
  ],
};

export const profileConfig: ProfileConfig = {
  avatar,
  name: "Mizuki",
  bio: "先輩達の気持ち、わかるんだよね",
};

export const sidebarConfig: SidebarLayoutConfig = {
  enable: true,
  position: "both",
  hideSidebarOnPostPage: false,
  leftComponents: [
    {
      type: "profile",
      enable: true,
      position: "top",
      showOnPostPage: true,
    },
    {
      type: "announcement",
      enable: true,
      position: "top",
      showOnPostPage: true,
    },
    {
      type: "categories",
      enable: true,
      position: "sticky",
      showOnPostPage: true,
      specificConfig: { collapseThreshold: 5 },
    },
    {
      type: "tags",
      enable: true,
      position: "sticky",
      showOnPostPage: true,
      specificConfig: { collapseThreshold: 20 },
    },
  ],
  rightComponents: [
    {
      type: "weather",
      enable: true,
      position: "top",
      showOnPostPage: true,
    },
    {
      type: "sidebarToc",
      enable: true,
      position: "sticky",
      showOnPostPage: true,
      hideOnNonPostPage: true,
    },
    {
      type: "latestTimeline",
      enable: true,
      position: "top",
      showOnPostPage: false,
      specificConfig: { latestTimeline: { limit: 2 } },
    },
    {
      type: "calendar",
      enable: true,
      position: "sticky",
      showOnPostPage: false,
      specificConfig: { calendar: { showHeatmap: true } },
    },
    {
      type: "stats",
      enable: true,
      position: "top",
      showOnPostPage: false,
    },
    {
      type: "siteInfo",
      enable: true,
      position: "top",
      showOnPostPage: false,
      specificConfig: { siteInfo: { buildPlatform: "Cloudflare Workers" } },
    },
  ],
  mobileBottomComponents: [
    { type: "weather", enable: true, showOnPostPage: true },
    { type: "profile", enable: true, showOnPostPage: true },
    { type: "announcement", enable: true, showOnPostPage: true },
    {
      type: "categories",
      enable: true,
      showOnPostPage: true,
      specificConfig: { collapseThreshold: 5 },
    },
    {
      type: "tags",
      enable: true,
      showOnPostPage: true,
      specificConfig: { collapseThreshold: 20 },
    },
    { type: "latestTimeline", enable: true, showOnPostPage: true },
    { type: "stats", enable: true, showOnPostPage: true },
    {
      type: "siteInfo",
      enable: true,
      showOnPostPage: true,
      specificConfig: { siteInfo: { buildPlatform: "Cloudflare Workers" } },
    },
  ],
};

export const announcementConfig: AnnouncementConfig = {
  title: "",
  closable: true,
};

export const timelineConfig: TimelineConfig = {
  title: "",
  description: "",
  itemsPerPage: 20,
};

export const analyticsConfig: AnalyticsConfig = siteConfig.analytics;

export const protectedContentConfig: ProtectedContentConfig = {
  turnstileSiteKey: "0x4AAAAAAHDpCtT54EV0qopV",
  sessionTtlSeconds: PROTECTED_SESSION_TTL_SECONDS,
  placeholderCover: PROTECTED_PLACEHOLDER_COVER,
};

export const weatherConfig: WeatherConfig = {
  dataUrl: "https://r2.446256.xyz/weather/onecall.json",
};
