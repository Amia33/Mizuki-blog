import type { AppearanceConfig } from "@/types/siteconfig";

export const appearanceConfig = {
  themes: {
    light: "mizuki-light",
    dark: "mizuki-dark",
  },
  defaultMode: "auto",
  banner: {
    enable: true,
    src: "assets/images/demo-banner.png",
    position: "center",
    credit: {
      enable: true,
      text: "空色天絵 / NEO TOKYO NOIR 01",
      url: "https://www.pixiv.net/artworks/111024784",
    },
  },
} satisfies AppearanceConfig;
