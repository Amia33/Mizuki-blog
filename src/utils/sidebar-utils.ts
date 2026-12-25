import type {
  SidebarLayoutConfig,
  WidgetComponentConfig,
  MobileBottomComponentConfig,
} from "@/types/sidebar";

export function isWidgetVisibleOnPageType(
  comp: {
    enable: boolean;
    showOnPostPage?: boolean;
    hideOnNonPostPage?: boolean;
  },
  isPostPage: boolean,
): boolean {
  if (!comp.enable) return false;
  if (isPostPage && comp.showOnPostPage === false) return false;
  if (!isPostPage && comp.hideOnNonPostPage === true) return false;
  return true;
}

export function getVisibleWidgets<T extends WidgetComponentConfig>(
  components: T[],
  side: "left" | "right",
  isPostPage: boolean,
  tocVisible: boolean,
): T[] {
  return components.filter((comp) => {
    if (!isWidgetVisibleOnPageType(comp, isPostPage)) return false;
    if (comp.type === "sidebarToc" && !tocVisible) return false;
    return true;
  });
}

export function getVisibleMobileWidgets(
  components: MobileBottomComponentConfig[],
  isPostPage: boolean,
  tocVisible: boolean,
): MobileBottomComponentConfig[] {
  return components.filter((comp) => {
    if (!isWidgetVisibleOnPageType(comp, isPostPage)) return false;
    if (comp.type === "sidebarToc" && !tocVisible) return false;
    return true;
  });
}

export function getSidebarState(
  config: SidebarLayoutConfig,
  isPostPage: boolean,
  tocVisible: boolean,
) {
  const sidebarActive =
    config.enable && !(isPostPage && config.hideSidebarOnPostPage === true);
  const leftWidgets =
    sidebarActive && config.position !== "right"
      ? getVisibleWidgets(config.leftComponents, "left", isPostPage, tocVisible)
      : [];
  const rightWidgets =
    sidebarActive && config.position !== "left"
      ? getVisibleWidgets(
          config.rightComponents,
          "right",
          isPostPage,
          tocVisible,
        )
      : [];
  const mobileWidgets = getVisibleMobileWidgets(
    config.mobileBottomComponents,
    isPostPage,
    tocVisible,
  );
  return {
    sidebarActive,
    leftWidgets,
    rightWidgets,
    mobileWidgets,
    hasLeft: leftWidgets.length > 0,
    hasRight: rightWidgets.length > 0,
  };
}
