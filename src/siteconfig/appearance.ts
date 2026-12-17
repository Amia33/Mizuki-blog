import type { AppearanceConfig } from "@/types/siteconfig";

export const appearanceConfig = {
  themes: {
    light: "mizuki-light",
    dark: "mizuki-dark",
  },
  defaultMode: "auto",
  banner: {
    enable: false,
    src: "assets/images/demo-banner.png",
    position: "center",
    credit: {
      enable: false,
      text: "",
      url: "",
    },
  },
} satisfies AppearanceConfig;
