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

export const PROTECTED_MEDIA_PLACEHOLDER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" role="img" aria-label="Protected media">
  <rect width="640" height="360" fill="#e5e7eb"/>
  <g fill="none" stroke="#64748b" stroke-width="10" stroke-linecap="round" stroke-linejoin="round">
    <rect x="250" y="158" width="140" height="110" rx="16" fill="#f8fafc"/>
    <path d="M282 158v-26a38 38 0 0 1 76 0v26"/>
    <circle cx="320" cy="211" r="12"/>
    <path d="M320 223v22"/>
  </g>
</svg>`;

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
  return new Response(PROTECTED_MEDIA_PLACEHOLDER_SVG, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Content-Disposition": "inline",
      "Cache-Control": "no-store",
      Vary: "Cookie",
      "X-Robots-Tag": "noindex, nofollow, noarchive",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
