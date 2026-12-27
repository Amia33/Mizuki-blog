import {
  PROTECTED_SLUG_PATTERN,
  PROTECTED_PASSWORD_PATTERN,
} from "@utils/protected-schema";
import { TURNSTILE_SITEVERIFY_URL } from "@/constants/protected";

export type SecretValue = string | { get(): Promise<string> };

export type ProtectedAuthEnv = {
  AUTH_DB: D1Database;
  UNLOCK_LIMITER: RateLimit;
  AUTH_HMAC_SECRET: SecretValue;
  VERCEL_VERIFY_URL: SecretValue;
  VERCEL_VERIFY_HOST: SecretValue;
  VERCEL_PROTECTION_BYPASS: SecretValue;
  TURNSTILE_SECRET: SecretValue;
};

export type ProtectedTargetType = "post" | "gallery";

export class ProtectedConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProtectedConfigError";
  }
}

const BASE64_STANDARD_PATTERN =
  /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
const VERIFY_HOST_PATTERN = /^[a-z0-9.-]+(?::\d{1,5})?$/;
const VERIFY_PATH_PATTERN = /^\/[a-z0-9]{1,128}$/;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function decodeBase64Strict(value: string): Uint8Array | null {
  if (
    !value ||
    value.length % 4 !== 0 ||
    !BASE64_STANDARD_PATTERN.test(value)
  ) {
    return null;
  }
  try {
    const binary = atob(value);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
  } catch {
    return null;
  }
}

export function encodeBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let index = 0; index < bytes.length; index += 1) {
    binary += String.fromCharCode(bytes[index]);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export async function sha256Hex(input: string | Uint8Array): Promise<string> {
  const source =
    typeof input === "string" ? new TextEncoder().encode(input) : input;
  const data = new Uint8Array(source.byteLength);
  data.set(source);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function hmacSha256Base64Url(
  secret: Uint8Array,
  message: string,
): Promise<string> {
  const secretBytes = new Uint8Array(secret.byteLength);
  secretBytes.set(secret);
  const messageSource = new TextEncoder().encode(message);
  const messageBytes = new Uint8Array(messageSource.byteLength);
  messageBytes.set(messageSource);
  const key = await crypto.subtle.importKey(
    "raw",
    secretBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, messageBytes);
  return encodeBase64Url(new Uint8Array(signature));
}

export type VerifierCanonicalInput = {
  timestamp: string;
  nonce: string;
  verifyPath: string;
  verifyHost: string;
  bodySha256Hex: string;
};

export function buildVerifierCanonicalString({
  timestamp,
  nonce,
  verifyPath,
  verifyHost,
  bodySha256Hex,
}: VerifierCanonicalInput): string {
  return [
    timestamp,
    nonce,
    "POST",
    verifyPath,
    verifyHost,
    "application/json",
    bodySha256Hex,
  ].join("\n");
}

export function generateNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return encodeBase64Url(bytes);
}

export function isValidVerifyHost(value: string): boolean {
  return value === value.toLowerCase() && VERIFY_HOST_PATTERN.test(value);
}

export async function readSecretValue(
  value: SecretValue,
  label: string,
): Promise<string> {
  const raw = typeof value === "string" ? value : await value.get();
  if (!raw) {
    throw new ProtectedConfigError(`${label} is missing.`);
  }
  return raw;
}

export type VerifierConfig = {
  verifyUrl: string;
  verifyPath: string;
  verifyHost: string;
  hmacSecret: Uint8Array;
  bypass: string;
};

export async function resolveVerifierConfig(
  env: Pick<
    ProtectedAuthEnv,
    | "AUTH_HMAC_SECRET"
    | "VERCEL_VERIFY_URL"
    | "VERCEL_VERIFY_HOST"
    | "VERCEL_PROTECTION_BYPASS"
  >,
): Promise<VerifierConfig> {
  const [verifyUrl, verifyHost, hmacRaw, bypass] = await Promise.all([
    readSecretValue(env.VERCEL_VERIFY_URL, "VERCEL_VERIFY_URL"),
    readSecretValue(env.VERCEL_VERIFY_HOST, "VERCEL_VERIFY_HOST"),
    readSecretValue(env.AUTH_HMAC_SECRET, "AUTH_HMAC_SECRET"),
    readSecretValue(env.VERCEL_PROTECTION_BYPASS, "VERCEL_PROTECTION_BYPASS"),
  ]);

  if (!isValidVerifyHost(verifyHost)) {
    throw new ProtectedConfigError("VERCEL_VERIFY_HOST is invalid.");
  }

  let parsed: URL;
  try {
    parsed = new URL(verifyUrl);
  } catch {
    throw new ProtectedConfigError("VERCEL_VERIFY_URL is not a URL.");
  }

  if (
    parsed.protocol !== "https:" ||
    parsed.username !== "" ||
    parsed.password !== "" ||
    parsed.search !== "" ||
    parsed.hash !== "" ||
    parsed.host !== verifyHost
  ) {
    throw new ProtectedConfigError(
      "VERCEL_VERIFY_URL does not match VERCEL_VERIFY_HOST.",
    );
  }

  if (!VERIFY_PATH_PATTERN.test(parsed.pathname)) {
    throw new ProtectedConfigError("VERCEL_VERIFY_URL path is invalid.");
  }

  const hmacSecret = decodeBase64Strict(hmacRaw);
  if (!hmacSecret || hmacSecret.length < 32) {
    throw new ProtectedConfigError("AUTH_HMAC_SECRET is invalid.");
  }

  return {
    verifyUrl: verifyUrl,
    verifyPath: parsed.pathname.slice(1),
    verifyHost,
    hmacSecret,
    bypass,
  };
}

export type VerifierRequestInput = {
  config: VerifierConfig;
  slug: string;
  password: string;
  passwordHash: string;
  clientIp: string;
  timestamp?: string;
  nonce?: string;
};

export type VerifierRequest = {
  url: string;
  body: string;
  headers: Record<string, string>;
  canonical: string;
  signature: string;
};

export async function buildVerifierRequest({
  config,
  slug,
  password,
  passwordHash,
  clientIp,
  timestamp = String(Math.floor(Date.now() / 1000)),
  nonce = generateNonce(),
}: VerifierRequestInput): Promise<VerifierRequest> {
  const body = JSON.stringify({ slug, password, passwordHash, clientIp });
  const bodySha256Hex = await sha256Hex(body);
  const canonical = buildVerifierCanonicalString({
    timestamp,
    nonce,
    verifyPath: config.verifyPath,
    verifyHost: config.verifyHost,
    bodySha256Hex,
  });
  const signature = await hmacSha256Base64Url(config.hmacSecret, canonical);
  return {
    url: config.verifyUrl,
    body,
    headers: {
      "Content-Type": "application/json",
      "x-verify-timestamp": timestamp,
      "x-verify-nonce": nonce,
      "x-verify-signature": signature,
      "x-vercel-protection-bypass": config.bypass,
    },
    canonical,
    signature,
  };
}

export type VerifierOutcome =
  "valid" | "invalid_password" | "rate_limited" | "unavailable";

export function mapVerifierResponse(
  status: number,
  payload: unknown,
): VerifierOutcome {
  if (status === 200 && payload && typeof payload === "object") {
    const result = payload as { valid?: unknown; errcode?: unknown };
    if (result.valid === true) return "valid";
    if (result.valid === false && result.errcode === "INVALID_PASSWORD") {
      return "invalid_password";
    }
  }
  if (status === 429) return "rate_limited";
  return "unavailable";
}

export async function verifyWithVerifier(
  env: ProtectedAuthEnv,
  input: {
    slug: string;
    password: string;
    passwordHash: string;
    clientIp: string;
  },
): Promise<VerifierOutcome> {
  let request: VerifierRequest;
  try {
    const config = await resolveVerifierConfig(env);
    request = await buildVerifierRequest({
      config,
      slug: input.slug,
      password: input.password,
      passwordHash: input.passwordHash,
      clientIp: input.clientIp,
    });
  } catch {
    return "unavailable";
  }

  try {
    const response = await fetch(request.url, {
      method: "POST",
      headers: request.headers,
      body: request.body,
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    return mapVerifierResponse(response.status, payload);
  } catch {
    return "unavailable";
  }
}

export type TurnstileOutcome = "ok" | "invalid" | "unavailable";

export async function verifyTurnstile(
  env: Pick<ProtectedAuthEnv, "TURNSTILE_SECRET">,
  token: string,
  remoteIp: string,
): Promise<TurnstileOutcome> {
  let secret: string;
  try {
    secret = await readSecretValue(env.TURNSTILE_SECRET, "TURNSTILE_SECRET");
  } catch {
    return "unavailable";
  }

  try {
    const response = await fetch(TURNSTILE_SITEVERIFY_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        secret,
        response: token,
        remoteip: remoteIp,
      }).toString(),
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    const result = (await response.json()) as { success?: unknown };
    return result.success === true ? "ok" : "invalid";
  } catch {
    return "unavailable";
  }
}

function isValidIPv4(value: string): boolean {
  const parts = value.split(".");
  if (parts.length !== 4) return false;
  return parts.every(
    (part) =>
      /^\d{1,3}$/.test(part) &&
      !(part.length > 1 && part.startsWith("0")) &&
      Number(part) <= 255,
  );
}

function countIPv6Groups(
  side: string,
  allowEmbeddedIPv4: boolean,
): number | null {
  if (!side) return 0;
  const tokens = side.split(":");
  let groups = 0;
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (!token) return null;
    const isLast = index === tokens.length - 1;
    if (allowEmbeddedIPv4 && isLast && token.includes(".")) {
      if (!isValidIPv4(token)) return null;
      groups += 2;
    } else if (/^[0-9a-fA-F]{1,4}$/.test(token)) {
      groups += 1;
    } else {
      return null;
    }
  }
  return groups;
}

function isValidIPv6(value: string): boolean {
  if (!/^[0-9a-fA-F:.]+$/.test(value) || value.includes(":::")) return false;
  const pieces = value.split("::");
  if (pieces.length > 2) return false;
  if (pieces.length === 2) {
    const [left, right] = pieces;
    const leftGroups = countIPv6Groups(left, false);
    const rightGroups = countIPv6Groups(right, true);
    if (leftGroups === null || rightGroups === null) return false;
    return leftGroups + rightGroups < 8;
  }
  const groups = countIPv6Groups(value, true);
  return groups === 8;
}

export function isValidIpAddress(value: string): boolean {
  return isValidIPv4(value) || isValidIPv6(value);
}

export type UnlockInput = {
  type: ProtectedTargetType;
  slug: string;
  password: string;
  turnstileToken: string;
};

export function parseUnlockPayload(
  value: unknown,
): { ok: true; value: UnlockInput } | { ok: false } {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ok: false };
  }
  const record = value as Record<string, unknown>;
  const allowedKeys = new Set(["type", "slug", "password", "turnstileToken"]);
  if (Object.keys(record).some((key) => !allowedKeys.has(key))) {
    return { ok: false };
  }
  if (record.type !== "post" && record.type !== "gallery") {
    return { ok: false };
  }
  if (
    typeof record.slug !== "string" ||
    !PROTECTED_SLUG_PATTERN.test(record.slug)
  ) {
    return { ok: false };
  }
  if (
    typeof record.password !== "string" ||
    !PROTECTED_PASSWORD_PATTERN.test(record.password)
  ) {
    return { ok: false };
  }
  if (
    typeof record.turnstileToken !== "string" ||
    record.turnstileToken.length === 0
  ) {
    return { ok: false };
  }
  return {
    ok: true,
    value: {
      type: record.type,
      slug: record.slug,
      password: record.password,
      turnstileToken: record.turnstileToken,
    },
  };
}

export function extractClientIp(
  headers: Headers,
): { ok: true; ip: string } | { ok: false } {
  const value = headers.get("cf-connecting-ip")?.trim() ?? "";
  if (!value || !isValidIpAddress(value)) return { ok: false };
  return { ok: true, ip: value };
}

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

export async function hasUnlockGrant(
  db: D1Database,
  userId: string,
  type: ProtectedTargetType,
  slug: string,
  now = Date.now(),
): Promise<boolean> {
  const row = await db
    .prepare(
      "SELECT 1 FROM unlock_grants WHERE user_id = ? AND target_type = ? AND slug = ? AND expires_at > ? LIMIT 1",
    )
    .bind(userId, type, slug, now)
    .first();
  return row !== null;
}

export async function upsertUnlockGrant(
  db: D1Database,
  userId: string,
  type: ProtectedTargetType,
  slug: string,
  expiresAt: number,
  createdAt = Date.now(),
): Promise<void> {
  await db
    .prepare(
      "INSERT INTO unlock_grants (user_id, target_type, slug, expires_at, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(user_id, target_type, slug) DO UPDATE SET expires_at = excluded.expires_at, created_at = excluded.created_at",
    )
    .bind(userId, type, slug, expiresAt, createdAt)
    .run();
}

export interface SessionLike {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): void;
  regenerate(): Promise<void>;
}

export async function getSessionUserId(
  session: SessionLike | undefined,
): Promise<string | null> {
  if (!session) return null;
  const userId = await session.get("userId");
  return typeof userId === "string" && isUuid(userId) ? userId : null;
}

export async function checkUnlockAccess(
  db: D1Database,
  session: SessionLike | undefined,
  type: ProtectedTargetType,
  slug: string,
): Promise<boolean> {
  const userId = await getSessionUserId(session);
  if (!userId) return false;
  return hasUnlockGrant(db, userId, type, slug);
}
