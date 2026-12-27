import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
import {
  buildVerifierCanonicalString,
  decodeBase64Strict,
  hmacSha256Base64Url,
  sha256Hex,
} from "@utils/protected-auth";

const VECTOR_BODY =
  '{"slug":"test-slug","password":"TestPass123!","passwordHash":"hash","clientIp":"203.0.113.1"}';
const VECTOR_SIGNATURE = "XLHNpJDQwrLntTyHEP79olNPF67HSfjV1hHEC5Q5Kdw";

describe("Workers runtime helpers", () => {
  it("matches the verifier HMAC vector in workerd WebCrypto", async () => {
    const secret = decodeBase64Strict(
      Buffer.alloc(32, 0x22).toString("base64"),
    );
    expect(secret).not.toBeNull();
    const canonical = buildVerifierCanonicalString({
      timestamp: "1700000000",
      nonce: "AAAAAAAAAAAAAAAAAAAAAA",
      verifyPath: "coroner5456",
      verifyHost: "example.test",
      bodySha256Hex: await sha256Hex(VECTOR_BODY),
    });
    expect(await hmacSha256Base64Url(secret!, canonical)).toBe(
      VECTOR_SIGNATURE,
    );
  });

  it("uses the configured SESSION KV binding with raw keys", async () => {
    await env.SESSION.put("workers-test-session", "value", {
      expirationTtl: 60,
    });
    expect(await env.SESSION.get("workers-test-session")).toBe("value");
  });

  it("has the AUTH_DB D1 binding available", async () => {
    const row = await env.AUTH_DB.prepare("SELECT 1 AS ok").first<{
      ok: number;
    }>();
    expect(row?.ok).toBe(1);
  });
});
