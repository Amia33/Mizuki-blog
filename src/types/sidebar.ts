export type WidgetComponentType =
  | "profile"
  | "announcement"
  | "categories"
  | "tags"
  | "sidebarToc"
  | "stats"
  | "calendar"
  | "siteInfo"
  | "latestTimeline"
  | "weather";

export type CalendarWidgetConfig = {
  showHeatmap: boolean;
};

export type SiteInfoWidgetConfig = {
  buildPlatform?: string;
  unknownBuildPlatform?: string;
};

export type LatestTimelineWidgetConfig = {
  limit?: number;
};

export type WidgetSpecificConfig = {
  collapseThreshold?: number;
  calendar?: CalendarWidgetConfig;
  siteInfo?: SiteInfoWidgetConfig;
  latestTimeline?: LatestTimelineWidgetConfig;
};

export type WidgetComponentConfig = {
  type: WidgetComponentType;
  enable: boolean;
  showTitle?: boolean;
  position?: "top" | "sticky";
  showOnPostPage?: boolean;
  hideOnNonPostPage?: boolean;
  specificConfig?: WidgetSpecificConfig;
};

export type MobileBottomComponentConfig = Omit<
  WidgetComponentConfig,
  "position"
>;

export type SidebarLayoutConfig = {
  enable: boolean;
  position: "left" | "right" | "both";
  hideSidebarOnPostPage?: boolean;
  leftComponents: WidgetComponentConfig[];
  rightComponents: WidgetComponentConfig[];
  mobileBottomComponents: MobileBottomComponentConfig[];
};
