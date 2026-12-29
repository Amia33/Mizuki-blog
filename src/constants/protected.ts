export const PROTECTED_SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;
export const PROTECTED_SESSION_COOKIE_NAME = "__Host-mizuki-session";
export const PROTECTED_SESSION_COOKIE_NAME_DEV = "mizuki-session";
export const PROTECTED_PLACEHOLDER_COVER = "/images/protected-cover.webp";
// Cloudflare Artifacts Workers Builds currently documents `main` as the only
// production branch; keep this in sync if the production branch is renamed.
export const PROTECTED_ASSET_BRANCH = "master";
export const PROTECTED_ASSETS_BUCKET_NAME = "mizuki-blog-private";
export const PROTECTED_ASSETS_KEY_PREFIX = "protected-assets";
export const PROTECTED_MEDIA_CACHE_SECONDS = 60;
export const TURNSTILE_SITEVERIFY_URL =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";
