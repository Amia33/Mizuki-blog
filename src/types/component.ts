import type { MarkdownHeading, Page } from "astro";
import type { ClassNameProps, StylableProps } from "./common";
import type { NavBarLink } from "./navigation";

export type WidgetLayoutProps = StylableProps & {
  name: string;
  id?: string;
  isCollapsed?: boolean;
};

export type TOCProps = ClassNameProps & {
  headings: MarkdownHeading[];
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
