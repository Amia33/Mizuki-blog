export type ThemeMode = "light" | "dark" | "auto";

export type ResolvedTheme = "light" | "dark";

export type ThemeWindow = Window & { __themeMediaListenerAdded?: boolean };
