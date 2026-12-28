import type { ImageMetadata } from "astro";
import {
  ALLOWED_REMOTE_VIDEO_HOSTS,
  VIDEO_FILE_PATTERN,
} from "@/constants/video";

function stripQueryAndHash(value: string): string {
  return value.split(/[?#]/, 1)[0] ?? value;
}

function isAllowedLocalPath(value: string): boolean {
  return value.startsWith("/") && !value.startsWith("//");
}

function isAllowedRemoteMediaUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      ALLOWED_REMOTE_VIDEO_HOSTS.includes(url.hostname)
    );
  } catch {
    return false;
  }
}

export function isAllowedVideoSource(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (isAllowedLocalPath(trimmed)) {
    return VIDEO_FILE_PATTERN.test(stripQueryAndHash(trimmed));
  }
  if (!isAllowedRemoteMediaUrl(trimmed)) return false;
  try {
    return VIDEO_FILE_PATTERN.test(new URL(trimmed).pathname);
  } catch {
    return false;
  }
}

export function resolveVideoPoster(
  poster: string | ImageMetadata | undefined,
): string | undefined {
  if (!poster) return undefined;
  if (typeof poster !== "string") return poster.src;
  const trimmed = poster.trim();
  if (!trimmed) return undefined;
  if (isAllowedLocalPath(trimmed)) return trimmed;
  if (isAllowedRemoteMediaUrl(trimmed)) return trimmed;
  throw new Error(
    `[Video] Unsupported poster source "${trimmed}". Use an imported local image, a root-relative path, or an allowed R2 URL.`,
  );
}

export function unsupportedVideoSourceMessage(value: string): string {
  return `[Video] Unsupported video source "${value}". Import a local video asset or use a root-relative path, /media/... URL, or one of: ${ALLOWED_REMOTE_VIDEO_HOSTS.join(", ")}.`;
}
