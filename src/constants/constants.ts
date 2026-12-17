export const PAGE_SIZE = 8;

export const LIGHT_MODE = "light" as const;
export const DARK_MODE = "dark" as const;
export const AUTO_MODE = "auto" as const;
export type ThemeMode = typeof LIGHT_MODE | typeof DARK_MODE | typeof AUTO_MODE;
export const DEFAULT_THEME: ThemeMode = AUTO_MODE;

export const BANNER_HEIGHT = 35;
export const BANNER_HEIGHT_EXTEND = 30;
export const BANNER_HEIGHT_HOME = BANNER_HEIGHT + BANNER_HEIGHT_EXTEND;

export const MAIN_PANEL_OVERLAPS_BANNER_HEIGHT = 3.5;

export const PAGE_WIDTH = 75;
