import type { ThemeMode } from "@constants/constants";

export type Locale = "en";

export type Favicon = {
  src: string;
  theme?: "light" | "dark";
  sizes?: string;
};

export type SiteConfig = {
  title: string;
  subtitle: string;
  description: string;
  siteUrl: string;
  lang: Locale;
  pagination: {
    postsPerPage: number;
  };
  toc: {
    enable: boolean;
    depth: 1 | 2 | 3;
  };
  favicon: Favicon[];
};

export type BannerConfig = {
  enable: boolean;
  src: string;
  position?: "top" | "center" | "bottom";
  credit: {
    enable: boolean;
    text: string;
    url?: string;
  };
};

export type AppearanceConfig = {
  themes: {
    light: string;
    dark: string;
  };
  defaultMode: ThemeMode;
  banner: BannerConfig;
};

export enum LinkPreset {
  Home = 0,
  Archive = 1,
  About = 2,
}

export type NavBarLink = {
  name: string;
  url: string;
  external?: boolean;
};

export type NavBarConfig = {
  links: (NavBarLink | LinkPreset)[];
};

export type ProfileConfig = {
  avatar?: string;
  name: string;
  bio?: string;
  links: {
    name: string;
    url: string;
    icon: string;
  }[];
};

export type LicenseConfig = {
  enable: boolean;
  name: string;
  url: string;
};

export type ExpressiveCodeConfig = {
  theme: "github-dark";
};
