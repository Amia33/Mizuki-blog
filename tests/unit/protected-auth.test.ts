import { describe, expect, it, vi, afterEach } from "vitest";
import {
  buildVerifierCanonicalString,
  buildVerifierRequest,
  decodeBase64Strict,
  encodeBase64Url,
  extractClientIp,
  generateNonce,
  hasUnlockGrant,
  hmacSha256Base64Url,
  isValidIpAddress,
  isValidVerifyHost,
  isUuid,
  mapVerifierResponse,
  parseUnlockPayload,
  resolveVerifierConfig,
  sha256Hex,
  upsertUnlockGrant,
  verifyTurnstile,
  verifyWithVerifier,
  type ProtectedAuthEnv,
  type VerifierConfig,
} from "@utils/protected-auth";
import {
  isValidArgon2idPhc,
  validateProtectedFrontmatter,
} from "@utils/protected-schema";
import {
  PROTECTED_PASSWORD_PATTERN,
  PROTECTED_SLUG_PATTERN,
} from "@utils/protected-schema";

const VECTOR_SECRET = new Uint8Array(Buffer.alloc(32, 0x22));
const VECTOR_SECRET_B64 = Buffer.alloc(32, 0x22).toString("base64");
const VECTOR_BODY =
  '{"slug":"test-slug","password":"TestPass123!","passwordHash":"hash","clientIp":"203.0.113.1"}';
const VECTOR_BODY_SHA =
  "e5c0aa72388bd5c74a7570c4cb88201b48d5d4cf0bf43940d00034d1e2bc56c8";
const VECTOR_CANONICAL = [
  "1700000000",
  "AAAAAAAAAAAAAAAAAAAAAA",
  "POST",
  "coroner5456",
  "example.test",
  "application/json",
  VECTOR_BODY_SHA,
].join("\n");
const VECTOR_SIGNATURE = "XLHNpJDQwrLntTyHEP79olNPF67HSfjV1hHEC5Q5Kdw";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function makeEnv(overrides: Partial<ProtectedAuthEnv> = {}): ProtectedAuthEnv {
  const secret = (value: string) => ({ get: async () => value });
  return {
    AUTH_DB: {} as D1Database,
    UNLOCK_LIMITER: {} as RateLimit,
    AUTH_HMAC_SECRET: secret(VECTOR_SECRET_B64),
    VERCEL_VERIFY_URL: secret("https://example.test/coroner5456"),
    VERCEL_VERIFY_HOST: secret("example.test"),
    VERCEL_PROTECTION_BYPASS: secret("bypass-secret"),
    TURNSTILE_SECRET: secret("turnstile-secret"),
    ...overrides,
  };
}

describe("verifier HMAC contract", () => {
  it("matches the fixed test vector byte-for-byte", async () => {
    const bodySha = await sha256Hex(VECTOR_BODY);
    expect(bodySha).toBe(VECTOR_BODY_SHA);
    const canonical = buildVerifierCanonicalString({
      timestamp: "1700000000",
      nonce: "AAAAAAAAAAAAAAAAAAAAAA",
      verifyPath: "coroner5456",
      verifyHost: "example.test",
      bodySha256Hex: bodySha,
    });
    expect(canonical).toBe(VECTOR_CANONICAL);
    expect(await hmacSha256Base64Url(VECTOR_SECRET, canonical)).toBe(
      VECTOR_SIGNATURE,
    );
  });

  it("builds exact headers and body", async () => {
    const config: VerifierConfig = {
      verifyUrl: "https://example.test/coronepath",
      verifyPath: "coronepath",
      verifyHost: "example.test",
      hmacSecret: VECTOR_SECRET,
      bypass: "bypass-value",
    };
    const request = await buildVerifierRequest({
      config,
      slug: "test-slug",
      password: "TestPass123!",
      passwordHash: "hash",
      clientIp: "203.0.113.1",
      timestamp: "1700000000",
      nonce: "AAAAAAAAAAAAAAAAAAAAAA",
    });
    expect(request.body).toBe(VECTOR_BODY);
    expect(request.headers).toEqual({
      "Content-Type": "application/json",
      "x-verify-timestamp": "1700000000",
      "x-verify-nonce": "AAAAAAAAAAAAAAAAAAAAAA",
      "x-verify-signature": expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
      "x-vercel-protection-bypass": "bypass-value",
    });
  });

  it("validates verifier config strictly", async () => {
    const config = await resolveVerifierConfig(makeEnv());
    expect(config.verifyUrl).toBe("https://example.test/coroner5456");
    expect(config.verifyPath).toBe("coroner5456");
    expect(config.verifyHost).toBe("example.test");
    expect(config.bypass).toBe("bypass-secret");
    expect(config.hmacSecret.length).toBe(32);

    await expect(
      resolveVerifierConfig(
        makeEnv({
          VERCEL_VERIFY_HOST: { get: async () => "other.test" },
        }),
      ),
    ).rejects.toThrow();
    await expect(
      resolveVerifierConfig(
        makeEnv({
          VERCEL_VERIFY_URL: {
            get: async () => "http://example.test/coronepath",
          },
        }),
      ),
    ).rejects.toThrow();
    await expect(
      resolveVerifierConfig(
        makeEnv({
          VERCEL_VERIFY_URL: {
            get: async () => "https://example.test/coronepath/",
          },
        }),
      ),
    ).rejects.toThrow();
    await expect(
      resolveVerifierConfig(
        makeEnv({
          AUTH_HMAC_SECRET: {
            get: async () => Buffer.alloc(16, 1).toString("base64"),
          },
        }),
      ),
    ).rejects.toThrow();
  });

  it("maps verifier statuses without exposing errcodes", () => {
    expect(mapVerifierResponse(200, { valid: true })).toBe("valid");
    expect(
      mapVerifierResponse(200, { valid: false, errcode: "INVALID_PASSWORD" }),
    ).toBe("invalid_password");
    expect(mapVerifierResponse(429, { errcode: "RATE_LIMITED" })).toBe(
      "rate_limited",
    );
    expect(
      mapVerifierResponse(401, { valid: false, errcode: "REPLAY_DETECTED" }),
    ).toBe("unavailable");
    expect(mapVerifierResponse(503, {})).toBe("unavailable");
    expect(mapVerifierResponse(200, { valid: false })).toBe("unavailable");
    expect(mapVerifierResponse(200, null)).toBe("unavailable");
  });

  it("fails closed on redirect, network and config errors", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => {
      throw new TypeError("redirect blocked");
    });
    vi.stubGlobal("fetch", fetchMock);
    const outcome = await verifyWithVerifier(makeEnv(), {
      slug: "test-slug",
      password: "TestPass123!",
      passwordHash: "hash",
      clientIp: "203.0.113.1",
    });
    expect(outcome).toBe("unavailable");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const init = fetchMock.mock.calls[0]?.[1];
    expect(init?.redirect).toBe("error");
    expect(init?.method).toBe("POST");

    const unavailable = await verifyWithVerifier(
      makeEnv({
        VERCEL_VERIFY_URL: { get: async () => "not-a-url" },
      }),
      {
        slug: "test-slug",
        password: "TestPass123!",
        passwordHash: "hash",
        clientIp: "203.0.113.1",
      },
    );
    expect(unavailable).toBe("unavailable");
  });
});

describe("validation and crypto primitives", () => {
  it("decodes strict base64 and encodes base64url", () => {
    expect(decodeBase64Strict(VECTOR_SECRET_B64)?.length).toBe(32);
    expect(decodeBase64Strict(VECTOR_SECRET_B64.replace(/=+$/, ""))).toBeNull();
    expect(decodeBase64Strict("not base64!!")).toBeNull();
    expect(
      decodeBase64Strict(Buffer.alloc(31, 1).toString("base64"))?.length,
    ).toBe(31);
    expect(encodeBase64Url(new Uint8Array([251, 255, 0]))).toBe("-_8A");
    expect(generateNonce()).toMatch(/^[A-Za-z0-9_-]{22}$/);
  });

  it("validates hosts, IPs, UUIDs, slugs, passwords and hashes", () => {
    expect(isValidVerifyHost("example.test")).toBe(true);
    expect(isValidVerifyHost("localhost:3000")).toBe(true);
    expect(isValidVerifyHost("Example.test")).toBe(false);
    expect(isValidVerifyHost("https://example.test")).toBe(false);

    expect(isValidIpAddress("203.0.113.1")).toBe(true);
    expect(isValidIpAddress("0.0.0.0")).toBe(true);
    expect(isValidIpAddress("256.1.1.1")).toBe(false);
    expect(isValidIpAddress("01.2.3.4")).toBe(false);
    expect(isValidIpAddress("2001:db8::1")).toBe(true);
    expect(isValidIpAddress("::1")).toBe(true);
    expect(isValidIpAddress("::ffff:192.0.2.1")).toBe(true);
    expect(isValidIpAddress("2001:db8::zz")).toBe(false);
    expect(isValidIpAddress("2001:db8:::1")).toBe(false);
    expect(isValidIpAddress("not-an-ip")).toBe(false);

    expect(isUuid("00000000-0000-4000-8000-000000000000")).toBe(true);
    expect(isUuid("not-a-uuid")).toBe(false);
    expect(PROTECTED_SLUG_PATTERN.test("post-1")).toBe(true);
    expect(PROTECTED_SLUG_PATTERN.test("Bad Slug")).toBe(false);
    expect(PROTECTED_PASSWORD_PATTERN.test("TestPass123!")).toBe(true);
    expect(PROTECTED_PASSWORD_PATTERN.test("bad pass")).toBe(false);

    const hash =
      "$argon2id$v=19$m=19456,t=2,p=1$IvFCkOu1vYzGL6RZZXlOCw$SP071/JLf5VMrNYkjdGD3dnQdmb2jeIVbd1a2XImPhQ";
    expect(isValidArgon2idPhc(hash)).toBe(true);
    expect(isValidArgon2idPhc(hash.replace("m=19456", "m=65536"))).toBe(false);
    expect(isValidArgon2idPhc(hash.replace("$argon2id$", "$argon2i$"))).toBe(
      false,
    );
    expect(
      validateProtectedFrontmatter({
        protected: true,
        passwordHash: hash,
        passwordHint: "hint",
      }),
    ).toEqual({ ok: true });
    expect(
      validateProtectedFrontmatter({ protected: true, passwordHash: hash }),
    ).toMatchObject({ ok: false, field: "passwordHint" });
    expect(validateProtectedFrontmatter({ protected: false })).toEqual({
      ok: true,
    });
  });

  it("parses unlock payload strictly", () => {
    const valid = {
      type: "post",
      slug: "protected-demo",
      password: "TestPass123!",
      turnstileToken: "token",
    };
    expect(parseUnlockPayload(valid)).toEqual({ ok: true, value: valid });
    expect(parseUnlockPayload({ ...valid, extra: true })).toEqual({
      ok: false,
    });
    expect(parseUnlockPayload({ ...valid, type: "page" })).toEqual({
      ok: false,
    });
    expect(parseUnlockPayload({ ...valid, slug: "Bad Slug" })).toEqual({
      ok: false,
    });
    expect(parseUnlockPayload({ ...valid, password: "bad pass" })).toEqual({
      ok: false,
    });
    expect(parseUnlockPayload(null)).toEqual({ ok: false });
  });
});

describe("client IP extraction", () => {
  it("fails closed on missing or invalid CF-Connecting-IP headers", () => {
    expect(extractClientIp(new Headers())).toEqual({ ok: false });
    expect(
      extractClientIp(new Headers({ "cf-connecting-ip": "bad ip" })),
    ).toEqual({ ok: false });
    expect(
      extractClientIp(new Headers({ "cf-connecting-ip": "203.0.113.5" })),
    ).toEqual({ ok: true, ip: "203.0.113.5" });
    expect(
      extractClientIp(new Headers({ "cf-connecting-ip": "2001:db8::1" })),
    ).toEqual({ ok: true, ip: "2001:db8::1" });
  });
});

describe("D1 grant helpers", () => {
  it("uses the composite primary key and expiry predicate without password_version", async () => {
    const capture: { sql?: string; params?: unknown[] } = {};
    const makeDb = (firstResult: unknown) =>
      ({
        prepare(sql: string) {
          capture.sql = sql;
          return {
            bind(...params: unknown[]) {
              capture.params = params;
              return {
                first: async () => firstResult,
                run: async () => ({ success: true }),
              };
            },
          };
        },
      }) as unknown as D1Database;

    await expect(
      hasUnlockGrant(
        makeDb({ "1": 1 }),
        "user-1",
        "post",
        "protected-demo",
        1234,
      ),
    ).resolves.toBe(true);
    expect(capture.sql).toContain(
      "user_id = ? AND target_type = ? AND slug = ? AND expires_at > ?",
    );
    expect(capture.sql).not.toContain("password_version");
    expect(capture.params).toEqual(["user-1", "post", "protected-demo", 1234]);

    await expect(
      hasUnlockGrant(makeDb(null), "user-1", "gallery", "protected-demo", 1234),
    ).resolves.toBe(false);

    await upsertUnlockGrant(
      makeDb(null),
      "user-1",
      "post",
      "protected-demo",
      5_000,
      1_000,
    );
    expect(capture.sql).toContain("ON CONFLICT(user_id, target_type, slug)");
    expect(capture.sql).not.toContain("password_version");
    expect(capture.params).toEqual([
      "user-1",
      "post",
      "protected-demo",
      5_000,
      1_000,
    ]);
  });
});

describe("Turnstile verification", () => {
  it("requires success and fails closed on errors", async () => {
    const fetchMock = vi.fn<typeof fetch>(async (_url, init) => {
      expect(init?.method).toBe("POST");
      expect(init?.redirect).toBe("error");
      const body = String(init?.body);
      expect(body).toContain("secret=turnstile-secret");
      expect(body).toContain("remoteip=203.0.113.5");
      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      verifyTurnstile(makeEnv(), "token", "203.0.113.5"),
    ).resolves.toBe("ok");

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ success: false }))),
    );
    await expect(
      verifyTurnstile(makeEnv(), "bad-token", "203.0.113.5"),
    ).resolves.toBe("invalid");

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("network");
      }),
    );
    await expect(
      verifyTurnstile(makeEnv(), "token", "203.0.113.5"),
    ).resolves.toBe("unavailable");

    await expect(
      verifyTurnstile(
        {
          TURNSTILE_SECRET: {
            get: async () => {
              throw new Error("missing");
            },
          },
        },
        "token",
        "203.0.113.5",
      ),
    ).resolves.toBe("unavailable");
  });
});
