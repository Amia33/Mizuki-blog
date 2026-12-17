import { LinkPreset, type NavBarConfig } from "@/types/siteconfig";

export const navBarConfig = {
  links: [LinkPreset.Home, LinkPreset.Archive, LinkPreset.About],
} satisfies NavBarConfig;
