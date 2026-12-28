export const prerender = false;

import { env } from "cloudflare:workers";
import type { APIRoute } from "astro";
import { PROTECTED_ASSETS_KEY_PREFIX } from "@/constants/protected";
import {
  checkUnlockAccess,
  type ProtectedTargetType,
} from "@utils/protected-auth";
import { PROTECTED_SLUG_PATTERN } from "@utils/protected-schema";
import {
  getProtectedAssetContentType,
  normalizeProtectedAssetFile,
} from "@utils/protected-asset-data";
import {
  parseByteRange,
  protectedMediaHeaders,
  protectedMediaPlaceholderResponse,
  protectedMediaRangeNotSatisfiableResponse,
} from "@utils/protected-media";

function decodeParam(value: unknown, join = false): string | null {
  if (Array.isArray(value)) {
    if (!join) return null;
    return value
      .map((part) => decodeParam(part, false))
      .filter(Boolean)
      .join("/");
  }
  if (typeof value !== "string" || value.length === 0) return null;
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

export const GET: APIRoute = async ({ params, session, request }) => {
  const typeParam = decodeParam(params.type);
  const type: ProtectedTargetType | null =
    typeParam === "post" || typeParam === "gallery" ? typeParam : null;
  const slug = decodeParam(params.slug);
  const rawFile = decodeParam(params.file, true);
  if (!type || !slug || !PROTECTED_SLUG_PATTERN.test(slug) || !rawFile) {
    return protectedMediaPlaceholderResponse();
  }

  const file = normalizeProtectedAssetFile(rawFile);
  if (!file) return protectedMediaPlaceholderResponse();

  const allowed = await checkUnlockAccess(
    env.AUTH_DB,
    session as never,
    type,
    slug,
  );
  if (!allowed) return protectedMediaPlaceholderResponse();

  const key = `${PROTECTED_ASSETS_KEY_PREFIX}/${type}/${slug}/${file}`;
  let headMetadataContentType: string | undefined;
  let byteRange: ReturnType<typeof parseByteRange> = null;
  const rangeHeader = request.headers.get("range");
  if (rangeHeader) {
    let head;
    try {
      head = await env.PROTECTED_ASSETS.head(key);
    } catch {
      return protectedMediaPlaceholderResponse();
    }
    if (!head) return protectedMediaPlaceholderResponse();
    headMetadataContentType = head.httpMetadata?.contentType;
    const parsed = parseByteRange(rangeHeader, head.size);
    if (parsed?.kind === "invalid") {
      return protectedMediaRangeNotSatisfiableResponse(parsed.total);
    }
    byteRange = parsed;
  }

  let object;
  try {
    object =
      byteRange?.kind === "partial"
        ? await env.PROTECTED_ASSETS.get(key, {
            range: { offset: byteRange.offset, length: byteRange.length },
          })
        : await env.PROTECTED_ASSETS.get(key);
  } catch {
    return protectedMediaPlaceholderResponse();
  }
  if (!object || !object.body) return protectedMediaPlaceholderResponse();

  const metadataContentType =
    object.httpMetadata?.contentType ?? headMetadataContentType;
  const contentType =
    metadataContentType && metadataContentType !== "application/octet-stream"
      ? metadataContentType
      : getProtectedAssetContentType(file);
  const headers = protectedMediaHeaders(contentType);
  if (byteRange?.kind === "partial") {
    headers["Content-Range"] =
      `bytes ${byteRange.start}-${byteRange.end}/${byteRange.total}`;
    headers["Content-Length"] = String(byteRange.length);
  } else if (typeof object.size === "number" && Number.isFinite(object.size)) {
    headers["Content-Length"] = String(object.size);
  }
  if (object.httpEtag) headers.ETag = object.httpEtag;

  return new Response(object.body, {
    status: byteRange?.kind === "partial" ? 206 : 200,
    headers,
  });
};
