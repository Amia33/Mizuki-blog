import avatar from "./assets/avatar.webp";
import banner from "./assets/banner.webp";
import { siteLang } from "./constants/site";
import type { ProfileConfig, SiteConfig } from "./types/config";
import { LinkPreset, type NavBarConfig } from "./types/navigation";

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
    credit: {
      enable: true,
      text: "포포포",
      url: "https://x.com/xp0p0p0x",
    },
  },
  toc: {
    enable: true,
    depth: 3,
  },
};

export const navBarConfig: NavBarConfig = {
  links: [
    LinkPreset.Home,
    LinkPreset.Archive,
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
