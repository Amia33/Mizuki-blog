import type { MarkdownHeading, Page } from "astro";
import type { ClassNameProps, StylableProps } from "./common";
import type { NavBarLink } from "./navigation";
import type { WidgetComponentConfig } from "./sidebar";

export type WidgetLayoutProps = StylableProps & {
  name: string;
  id?: string;
  isCollapsed?: boolean;
  showTitle?: boolean;
  moreHref?: string;
  moreLabel?: string;
};

export type WidgetComponentProps = StylableProps & {
  widgetConfig?: WidgetComponentConfig;
  headings?: MarkdownHeading[];
  isPostPage?: boolean;
};

export type SidebarProps = ClassNameProps & {
  side?: "left" | "right" | "bottom";
  headings?: MarkdownHeading[];
  isPostPage?: boolean;
  tocVisible?: boolean;
};

export type TOCProps = ClassNameProps & {
  headings?: MarkdownHeading[];
  widgetConfig?: WidgetComponentConfig;
};

export type PaginationProps = {
  page: Page<unknown>;
};

export type NavMenuPanelProps = {
  links: NavBarLink[];
};

export type FormattedDateProps = {
  date: Date;
};
