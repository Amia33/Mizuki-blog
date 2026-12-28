const ASSET_FILE_PATTERN =
  /^.+\.(?:png|jpe?g|webp|avif|gif|svg|mp4|m4v|webm|ogv|ogg|mov)$/i;
const CONTENT_TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  avif: "image/avif",
  gif: "image/gif",
  svg: "image/svg+xml",
  mp4: "video/mp4",
  m4v: "video/x-m4v",
  webm: "video/webm",
  ogv: "video/ogg",
  ogg: "video/ogg",
  mov: "video/quicktime",
};

export function normalizeProtectedAssetFile(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith("/") || trimmed.includes("\\")) {
    return null;
  }
  const segments = trimmed.split("/");
  if (
    segments.some(
      (segment) => segment.length === 0 || segment === "." || segment === "..",
    )
  ) {
    return null;
  }
  const normalized = segments.join("/");
  return ASSET_FILE_PATTERN.test(normalized) ? normalized : null;
}

export function getProtectedAssetContentType(file: string): string {
  const extension = file.split(".").pop()?.toLowerCase() ?? "";
  return CONTENT_TYPES[extension] ?? "application/octet-stream";
}
