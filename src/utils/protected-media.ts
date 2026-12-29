import { PROTECTED_MEDIA_CACHE_SECONDS } from "@/constants/protected";
import type { ProtectedTargetType } from "@utils/protected-auth";
import { normalizeProtectedAssetFile } from "@utils/protected-asset-data";

export type ParsedByteRange =
  | {
      kind: "partial";
      start: number;
      end: number;
      offset: number;
      length: number;
      total: number;
    }
  | {
      kind: "invalid";
      total: number;
    };

export function parseByteRange(
  header: string | null,
  totalSize: number,
): ParsedByteRange | null {
  const trimmed = header?.trim();
  if (!trimmed) return null;
  if (!trimmed.toLowerCase().startsWith("bytes=")) return null;
  const spec = trimmed.slice(6).trim();
  if (!spec || spec.includes(",")) return null;
  const match = /^(\d*)-(\d*)$/.exec(spec);
  if (!match || (!match[1] && !match[2])) {
    return { kind: "invalid", total: totalSize };
  }
  if (!Number.isFinite(totalSize) || totalSize <= 0) {
    return { kind: "invalid", total: 0 };
  }
  if (!match[1]) {
    const suffix = Number(match[2]);
    if (!Number.isFinite(suffix) || suffix <= 0) {
      return { kind: "invalid", total: totalSize };
    }
    const start = Math.max(0, totalSize - suffix);
    const end = totalSize - 1;
    return {
      kind: "partial",
      start,
      end,
      offset: start,
      length: end - start + 1,
      total: totalSize,
    };
  }
  const start = Number(match[1]);
  if (!Number.isFinite(start) || start >= totalSize) {
    return { kind: "invalid", total: totalSize };
  }
  const rawEnd = match[2] ? Number(match[2]) : totalSize - 1;
  if (!Number.isFinite(rawEnd) || rawEnd < start) {
    return { kind: "invalid", total: totalSize };
  }
  const end = Math.min(rawEnd, totalSize - 1);
  return {
    kind: "partial",
    start,
    end,
    offset: start,
    length: end - start + 1,
    total: totalSize,
  };
}

export const PROTECTED_MEDIA_PLACEHOLDER_WEBP_BASE64 =
  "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";

export function getProtectedMediaPlaceholderWebp(): Uint8Array<ArrayBuffer> {
  const binary = atob(PROTECTED_MEDIA_PLACEHOLDER_WEBP_BASE64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

export function buildProtectedMediaUrl(
  type: ProtectedTargetType,
  slug: string,
  file: string,
): string | null {
  const normalized = normalizeProtectedAssetFile(file);
  if (!normalized) return null;
  const encodedFile = normalized
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  return `/media/${type}/${encodeURIComponent(slug)}/${encodedFile}`;
}

export function resolveProtectedAssetUrl(
  type: ProtectedTargetType,
  slug: string,
  ref: string,
): string | null {
  const trimmed = ref.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith("data:") ||
    /^(?:https?:)?\/\//i.test(trimmed) ||
    trimmed.startsWith("/")
  ) {
    return trimmed;
  }
  const normalizedRef = trimmed.replace(/^\.\//, "");
  return buildProtectedMediaUrl(type, slug, normalizedRef);
}

export function protectedMediaHeaders(
  contentType: string,
): Record<string, string> {
  return {
    "Content-Type": contentType,
    "Content-Disposition": "inline",
    "Cache-Control": `private, max-age=${PROTECTED_MEDIA_CACHE_SECONDS}`,
    Vary: "Cookie",
    "Cloudflare-CDN-Cache-Control": "no-store",
    "X-Robots-Tag": "noindex, nofollow, noarchive",
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes",
  };
}

export function protectedMediaRangeNotSatisfiableResponse(
  totalSize: number,
): Response {
  return new Response(null, {
    status: 416,
    headers: {
      "Content-Range": `bytes */${totalSize}`,
      "Accept-Ranges": "bytes",
      "Cache-Control": "no-store",
      Vary: "Cookie",
      "Cloudflare-CDN-Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export function protectedMediaPlaceholderResponse(): Response {
  return new Response(getProtectedMediaPlaceholderWebp(), {
    status: 200,
    headers: {
      "Content-Type": "image/webp",
      "Content-Disposition": "inline",
      "Cache-Control": "no-store",
      Vary: "Cookie",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
