export const prerender = false;

import { env } from "cloudflare:workers";
import type { APIRoute } from "astro";
import { PROTECTED_SESSION_TTL_SECONDS } from "@/constants/protected";
import type { ProtectedAuthEnv } from "@utils/protected-auth";
import {
  extractClientIp,
  getSessionUserId,
  parseUnlockPayload,
  upsertUnlockGrant,
  verifyTurnstile,
  verifyWithVerifier,
} from "@utils/protected-auth";
import { getProtectedTarget } from "@utils/protected-content";
import { readBoundedText } from "@utils/protected-http";

const MAX_BODY_BYTES = 4096;
const runtimeEnv = env as unknown as ProtectedAuthEnv;

function jsonResponse(
  status: number,
  body: { ok: boolean; redirect?: string; error?: string },
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export const POST: APIRoute = async ({ request, session }) => {
  const contentType = request.headers.get("content-type");
  if (contentType !== "application/json") {
    return jsonResponse(400, { ok: false, error: "invalid" });
  }

  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) {
    return jsonResponse(403, { ok: false, error: "invalid" });
  }

  const body = await readBoundedText(request, MAX_BODY_BYTES);
  if (!body.ok) {
    return body.reason === "too_large"
      ? jsonResponse(413, { ok: false, error: "unavailable" })
      : jsonResponse(400, { ok: false, error: "invalid" });
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(body.text);
  } catch {
    return jsonResponse(400, { ok: false, error: "invalid" });
  }

  const parsed = parseUnlockPayload(parsedJson);
  if (!parsed.ok) {
    return jsonResponse(400, { ok: false, error: "invalid" });
  }
  const input = parsed.value;

  const clientIpResult = extractClientIp(request.headers);
  if (!clientIpResult.ok) {
    return jsonResponse(503, { ok: false, error: "unavailable" });
  }
  const clientIp = clientIpResult.ip;

  let target;
  try {
    target = await getProtectedTarget(input.type, input.slug);
  } catch {
    return jsonResponse(503, { ok: false, error: "unavailable" });
  }
  if (!target) {
    return jsonResponse(200, { ok: false, error: "invalid" });
  }

  const turnstile = await verifyTurnstile(
    runtimeEnv,
    input.turnstileToken,
    clientIp,
  );
  if (turnstile === "unavailable") {
    return jsonResponse(503, { ok: false, error: "unavailable" });
  }
  if (turnstile !== "ok") {
    return jsonResponse(200, { ok: false, error: "invalid" });
  }

  try {
    const limit = await runtimeEnv.UNLOCK_LIMITER.limit({
      key: `${clientIp}:${input.type}:${input.slug}`,
    });
    if (!limit.success) {
      return jsonResponse(429, { ok: false, error: "rate_limited" });
    }
  } catch {
    return jsonResponse(503, { ok: false, error: "unavailable" });
  }

  const outcome = await verifyWithVerifier(runtimeEnv, {
    slug: input.slug,
    password: input.password,
    passwordHash: target.passwordHash,
    clientIp,
  });

  if (outcome === "invalid_password") {
    return jsonResponse(200, { ok: false, error: "invalid" });
  }
  if (outcome === "rate_limited") {
    return jsonResponse(429, { ok: false, error: "rate_limited" });
  }
  if (outcome !== "valid") {
    return jsonResponse(503, { ok: false, error: "unavailable" });
  }

  if (!session) {
    return jsonResponse(503, { ok: false, error: "unavailable" });
  }

  try {
    const existingUserId = await getSessionUserId(session as never);
    const userId = existingUserId ?? crypto.randomUUID();
    await session.regenerate();
    session.set("userId", userId);
    await upsertUnlockGrant(
      runtimeEnv.AUTH_DB,
      userId,
      input.type,
      input.slug,
      Date.now() + PROTECTED_SESSION_TTL_SECONDS * 1000,
    );
    const redirect =
      input.type === "post" ? `/posts/${input.slug}` : `/gallery/${input.slug}`;
    return jsonResponse(200, { ok: true, redirect });
  } catch {
    return jsonResponse(503, { ok: false, error: "unavailable" });
  }
};
