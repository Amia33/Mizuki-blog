import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";

export function normalizePath(path: string): string {
  if (!path) return "/";
  const [pathname, ...queryParts] = path.split("?");
  let clean = pathname.replace(/\/+/g, "/");
  if (clean.length > 1) {
    clean = clean.replace(/\/+$/, "");
  }
  if (!clean) clean = "/";
  return queryParts.length > 0 ? `${clean}?${queryParts.join("?")}` : clean;
}

export function url(path: string): string {
  const base = (import.meta.env.BASE_URL || "/").replace(/\/+$/, "");
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return normalizePath(`${base}${normalized}`);
}

export function pathsEqual(path1: string, path2: string): boolean {
  const normalizedPath1 = normalizePath(path1).replace(/\/$/, "").toLowerCase();
  const normalizedPath2 = normalizePath(path2).replace(/\/$/, "").toLowerCase();
  return normalizedPath1 === (normalizedPath2 || "/");
}

export function isActivePath(href: string, pathname: string): boolean {
  const hrefPath = normalizePath(href).replace(/\/$/, "") || "/";
  const currentPath = normalizePath(pathname).replace(/\/$/, "") || "/";
  if (hrefPath === "/") return currentPath === "/";
  return currentPath === hrefPath || currentPath.startsWith(`${hrefPath}/`);
}

export function getPostUrlBySlug(slug: string): string {
  return url(`/posts/${slug}`);
}

export function getTagUrl(tag: string): string {
  if (!tag) return url("/archive");
  return url(`/archive?tag=${encodeURIComponent(tag.trim())}`);
}

export function getCategoryUrl(category: string | null | undefined): string {
  if (
    !category ||
    category.trim() === "" ||
    category.trim().toLowerCase() === i18n(I18nKey.uncategorized).toLowerCase()
  ) {
    return url("/archive?uncategorized=true");
  }
  return url(`/archive?category=${encodeURIComponent(category.trim())}`);
}

export function getDir(path: string): string {
  const lastSlashIndex = path.lastIndexOf("/");
  if (lastSlashIndex < 0) return "/";
  return path.substring(0, lastSlashIndex + 1);
}
