import { appearanceConfig } from "@siteconfig/appearance";
import {
  AUTO_MODE,
  DARK_MODE,
  DEFAULT_THEME,
  LIGHT_MODE,
  type ThemeMode,
} from "@constants/constants";

export function getStoredTheme(): ThemeMode {
  const stored = localStorage.getItem("theme") as ThemeMode | null;
  if (stored === LIGHT_MODE || stored === DARK_MODE || stored === AUTO_MODE) {
    return stored;
  }
  return DEFAULT_THEME;
}

export function resolveTheme(theme: ThemeMode): "light" | "dark" {
  if (theme === LIGHT_MODE) return "light";
  if (theme === DARK_MODE) return "dark";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function applyThemeToDocument(theme: ThemeMode): void {
  const resolved = resolveTheme(theme);
  const root = document.documentElement;
  root.dataset.theme =
    resolved === "dark"
      ? appearanceConfig.themes.dark
      : appearanceConfig.themes.light;
  root.classList.toggle("dark", resolved === "dark");
  root.style.colorScheme = resolved;
}

export function setTheme(theme: ThemeMode): void {
  localStorage.setItem("theme", theme);
  applyThemeToDocument(theme);
}
