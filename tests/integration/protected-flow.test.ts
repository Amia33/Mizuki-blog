import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bindings } from "cf/config";
import { createTestServer } from "@cloudflare/test-server";
import { HttpResponse, http } from "msw";
import { setupServer } from "msw/node";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  PROTECTED_ASSETS_BUCKET_NAME,
  PROTECTED_ASSETS_KEY_PREFIX,
} from "@/constants/protected";
import {
  buildVerifierCanonicalString,
  decodeBase64Strict,
  hmacSha256Base64Url,
  sha256Hex,
} from "@utils/protected-auth";
import { getProtectedAssetContentType } from "@utils/protected-asset-data";

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const ASSETS_DIR = path.join(
  REPO_ROOT,
  ".cloudflare/output/v1/workers/default/assets",
);
const TEST_SECRET_BYTES = Buffer.alloc(32, 0x22);
const SECRETS: Record<string, string> = {
  AUTH_HMAC_SECRET: TEST_SECRET_BYTES.toString("base64"),
  VERCEL_VERIFY_URL: "https://example.test/coroner5456",
  VERCEL_VERIFY_HOST: "example.test",
  VERCEL_PROTECTION_BYPASS: "vercel-bypass-test",
  TURNSTILE_SECRET: "turnstile-secret-test",
};
const VERIFY_URL = SECRETS.VERCEL_VERIFY_URL!;
const TEST_PASSWORD = "TestPass123!";
const TEST_VIDEO_BYTES = new Uint8Array(
  fs.readFileSync(
    path.join(REPO_ROOT, "src/content/posts/protected-demo/clip.mp4"),
  ),
);
const TEST_POST_BODY_WEBP = new Uint8Array(
  fs.readFileSync(
    path.join(REPO_ROOT, "src/content/posts/protected-demo/body.webp"),
  ),
);

type MockWorker = {
  miniflareConfig: {
    name: string;
    compatibilityDate: string;
    manifest: {
      mainModule: string;
      modules: Record<string, { type: "esm"; contents: string }>;
    };
  };
};

function mockSecretWorker(name: string, value: string): MockWorker {
  return {
    miniflareConfig: {
      name,
      compatibilityDate: "2025-01-01",
      manifest: {
        mainModule: "index.mjs",
        modules: {
          "index.mjs": {
            type: "esm",
            contents: `import { WorkerEntrypoint } from "cloudflare:workers";
export default class extends WorkerEntrypoint {
  async get() { return ${JSON.stringify(value)}; }
}`,
          },
        },
      },
    },
  };
}

const secretNames = Object.keys(SECRETS);
const envOverrides = {
  AUTH_DB: bindings.d1(),
  SESSION: bindings.kv(),
  PROTECTED_ASSETS: bindings.r2({ name: PROTECTED_ASSETS_BUCKET_NAME }),
  ...Object.fromEntries(
    secretNames.map((name) => [
      name,
      bindings.worker({ worker: `mock-${name.toLowerCase()}` }),
    ]),
  ),
};

const server = createTestServer({
  workers: [
    { projectDir: ".", envOverrides },
    ...secretNames.map((name) =>
      mockSecretWorker(`mock-${name.toLowerCase()}`, SECRETS[name]!),
    ),
  ],
  remoteBindings: false,
});

type ServerResponse = Awaited<ReturnType<typeof server.fetch>>;

const worker = server.getWorker("mizuki-blog") as unknown as {
  applyD1Migrations(binding: string): Promise<void>;
  getEnv(): Promise<{ PROTECTED_ASSETS: R2Bucket }>;
};

type CapturedRequest = { url: string; headers: Headers; body: string };
const verifierRequests: CapturedRequest[] = [];
let turnstileRequests = 0;
let origin = "";

const network = setupServer();

function parseVerifierBody(body: string): { password?: string } {
  try {
    const value: unknown = JSON.parse(body);
    return value && typeof value === "object"
      ? (value as { password?: string })
      : {};
  } catch {
    return {};
  }
}

function installHandlers() {
  network.use(
    http.post(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      async ({ request }) => {
        turnstileRequests += 1;
        const text = await request.text();
        const params = new URLSearchParams(text);
        if (params.get("response") === "fail-turnstile") {
          return HttpResponse.json({ success: false });
        }
        return HttpResponse.json({ success: true });
      },
    ),
    http.post(VERIFY_URL, async ({ request }) => {
      const body = await request.text();
      verifierRequests.push({
        url: request.url,
        headers: request.headers,
        body,
      });
      const parsed = parseVerifierBody(body);
      if (parsed.password === "WrongPass123!") {
        return HttpResponse.json({
          valid: false,
          errcode: "INVALID_PASSWORD",
        });
      }
      if (parsed.password === "RateLimitPass1") {
        return HttpResponse.json(
          { valid: false, errcode: "RATE_LIMITED" },
          { status: 429 },
        );
      }
      if (parsed.password === "Unavailable1") {
        return HttpResponse.json({}, { status: 503 });
      }
      if (parsed.password === "ReplayPass123!") {
        return HttpResponse.json(
          { valid: false, errcode: "REPLAY_DETECTED" },
          { status: 401 },
        );
      }
      if (parsed.password === "RedirectPass1") {
        return new HttpResponse(null, {
          status: 302,
          headers: { Location: "https://evil.test/redirect" },
        });
      }
      if (parsed.password === "NetworkError1") {
        return HttpResponse.error();
      }
      return HttpResponse.json({ valid: true });
    }),
  );
}

beforeAll(async () => {
  network.listen({ onUnhandledFrame: "error" });
  await server.listen();
});

beforeEach(async () => {
  await server.reset();
  const listening = await server.listen();
  origin = listening.url.origin;
  verifierRequests.length = 0;
  turnstileRequests = 0;
  network.resetHandlers();
  installHandlers();
  await worker.applyD1Migrations("AUTH_DB");
  await seedProtectedAssets();
});

afterAll(async () => {
  network.close();
  await server.close();
});

async function unlockRequest(
  options: {
    headers?: Record<string, string>;
    payload?: Record<string, unknown>;
    rawBody?: string;
    omitOrigin?: boolean;
  } = {},
): Promise<ServerResponse> {
  const payload = {
    type: "post",
    slug: "protected-demo",
    password: TEST_PASSWORD,
    turnstileToken: "ok-token",
    ...options.payload,
  };
  return server.fetch("/api/unlock", {
    method: "POST",
    redirect: "manual",
    headers: {
      "content-type": "application/json",
      ...(options.omitOrigin ? {} : { origin }),
      "cf-connecting-ip": "203.0.113.5",
      ...options.headers,
    },
    body: options.rawBody ?? JSON.stringify(payload),
  });
}

function sessionCookie(response: ServerResponse): {
  header: string;
  pair: string;
  value: string;
} | null {
  const header = response.headers.get("set-cookie");
  if (!header) return null;
  const match = header.match(/(?:__Host-)?mizuki-session=([^;]+)/);
  if (!match) return null;
  return { header, pair: match[0], value: match[1]! };
}

async function fetchProtected(pathname: string, cookie?: string) {
  return server.fetch(pathname, {
    redirect: "manual",
    headers: cookie ? { cookie } : {},
  });
}

function readProtectedHash(type: "post" | "gallery"): string {
  const base = type === "post" ? "posts" : "gallery";
  const file = path.join(
    REPO_ROOT,
    "src/content",
    base,
    "protected-demo",
    "index.mdx",
  );
  const text = fs.readFileSync(file, "utf8");
  const match = text.match(/^passwordHash:\s*(.+)$/m);
  if (!match) throw new Error("missing fixture passwordHash");
  return JSON.parse(match[1]!.trim()) as string;
}

async function seedProtectedAssets() {
  const env = await worker.getEnv();
  const fixtures: Array<["post" | "gallery", string, string]> = [
    ["post", "protected-demo", "cover.webp"],
    ["post", "protected-demo", "body.webp"],
    ["post", "protected-demo", "clip.mp4"],
    ["gallery", "protected-demo", "cover.webp"],
    ["gallery", "protected-demo", "body.webp"],
  ];
  for (const [type, slug, file] of fixtures) {
    const sourceBase = type === "post" ? "posts" : "gallery";
    const filePath = path.join(
      REPO_ROOT,
      "src/content",
      sourceBase,
      slug,
      ...file.split("/"),
    );
    const raw = fs.readFileSync(filePath);
    const bytes = new Uint8Array(raw.byteLength);
    bytes.set(raw);
    await env.PROTECTED_ASSETS.put(
      `${PROTECTED_ASSETS_KEY_PREFIX}/${type}/${slug}/${file}`,
      bytes,
      { httpMetadata: { contentType: getProtectedAssetContentType(file) } },
    );
  }
}

function collectFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const files: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...collectFiles(full));
    else files.push(full);
  }
  return files;
}

describe("protected listings, routes, and leak checks", () => {
  it("serves public static detail pages and gates protected SSR pages", async () => {
    const publicPost = await server.fetch("/posts/first-post");
    expect(publicPost.status).toBe(200);
    const publicHtml = await publicPost.text();
    expect(publicHtml).toContain("First Post");
    expect(publicHtml).not.toContain("SECRET_PROTECTED_BODY_MARKER");

    const protectedPost = await fetchProtected("/posts/protected-demo");
    expect(protectedPost.status).toBe(302);
    expect(protectedPost.headers.get("location")).toBe(
      "/unlock/post/protected-demo",
    );
    expect(await protectedPost.text()).toBe("");

    const protectedGallery = await fetchProtected("/gallery/protected-demo");
    expect(protectedGallery.status).toBe(302);
    expect(protectedGallery.headers.get("location")).toBe(
      "/unlock/gallery/protected-demo",
    );

    const unknown = await fetchProtected("/posts/does-not-exist");
    expect(unknown.status).toBe(404);
    expect(await unknown.text()).toContain("Page not found");
  });

  it("renders placeholders in public listings and hides real protected metadata", async () => {
    const expectations: Array<[string, string]> = [
      ["/", "Protected content"],
      ["/archive", "Protected content"],
      ["/gallery", "Protected content"],
    ];
    for (const [pathname, placeholder] of expectations) {
      const response = await server.fetch(pathname);
      expect(response.status).toBe(200);
      const html = await response.text();
      expect(html).toContain(placeholder);
      for (const secret of [
        "Protected Demo Post",
        "Protected Demo Gallery",
        "SECRET_DESCRIPTION_POST",
        "SECRET_DESCRIPTION_GALLERY",
        "SECRET_PROTECTED_BODY_MARKER",
        "SECRET_PROTECTED_GALLERY_BODY_MARKER",
        "secret-tag",
        "secret-gallery-tag",
        "Secret Category",
        "Secret Location",
        "SECRET_PROTECTED_ASSET_POST_COVER",
        "SECRET_PROTECTED_ASSET_POST_BODY",
        "SECRET_PROTECTED_ASSET_GALLERY_COVER",
        "SECRET_PROTECTED_ASSET_GALLERY_BODY",
      ]) {
        expect(html, `${pathname} leaked ${secret}`).not.toContain(secret);
      }
    }

    for (const pathname of ["/tags", "/categories", "/series"]) {
      const response = await server.fetch(pathname);
      expect(response.status).toBe(200);
      const html = await response.text();
      expect(html).not.toContain("secret-tag");
      expect(html).not.toContain("secret-gallery-tag");
      expect(html).not.toContain("Secret Category");
      expect(html).not.toContain("Protected Demo Post");
      expect(html).not.toContain("Protected Demo Gallery");
    }
  });

  it("renders static unlock pages without protected body or hash", async () => {
    for (const [type, slug] of [
      ["post", "protected-demo"],
      ["gallery", "protected-demo"],
    ] as const) {
      const response = await server.fetch(`/unlock/${type}/${slug}`);
      expect(response.status).toBe(200);
      const html = await response.text();
      expect(html).toContain("unlock-form");
      expect(html).toContain("demo password");
      expect(html).toContain("Protected content");
      expect(html).toMatch(
        /<meta name="robots" content="noindex, nofollow, noarchive"\s*\/?>/,
      );
      expect(html).not.toContain("passwordHash");
      expect(html).not.toContain("argon2id");
      expect(html).not.toContain("SECRET_PROTECTED_BODY_MARKER");
      expect(html).not.toContain("SECRET_PROTECTED_GALLERY_BODY_MARKER");
      expect(html).not.toContain("Protected Demo Post");
      expect(html).not.toContain("Protected Demo Gallery");
    }
  });

  it("keeps protected content and real metadata out of static assets and Pagefind", () => {
    const markers = [
      "Protected Demo Post",
      "Protected Demo Gallery",
      "SECRET_DESCRIPTION_POST",
      "SECRET_DESCRIPTION_GALLERY",
      "SECRET_PROTECTED_BODY_MARKER",
      "SECRET_PROTECTED_GALLERY_BODY_MARKER",
      "secret-tag",
      "secret-gallery-tag",
      "Secret Category",
      "Secret Location",
      "SECRET_PROTECTED_ASSET_POST_COVER",
      "SECRET_PROTECTED_ASSET_POST_BODY",
      "SECRET_PROTECTED_ASSET_GALLERY_COVER",
      "SECRET_PROTECTED_ASSET_GALLERY_BODY",
    ];
    const files = collectFiles(ASSETS_DIR).filter(
      (file) =>
        /\.(html|js|mjs|json|xml|txt|svg|pagefind)$/.test(file) ||
        file.includes("/pagefind/"),
    );
    for (const file of files) {
      if (file.endsWith(".wasm")) continue;
      const content = fs.readFileSync(file, "utf8");
      for (const marker of markers) {
        expect(content, `${file} leaked ${marker}`).not.toContain(marker);
      }
    }
    const assetsIgnore = fs.readFileSync(
      path.join(ASSETS_DIR, ".assetsignore"),
      "utf8",
    );
    expect(assetsIgnore).toContain("_worker.js");
    expect(assetsIgnore).not.toContain("_protected-assets");
    const protectedAssetFiles = files.filter((file) =>
      /protected-demo\.(?:svg|jpg|jpeg|png|webp|avif|gif|mp4|m4v|webm|ogv|ogg|mov)/i.test(
        file,
      ),
    );
    expect(protectedAssetFiles).toEqual([]);
    const protectedVideoFiles = files.filter((file) =>
      /(?:^|\/)clip\.[^/]+\.(?:mp4|m4v|webm|ogv|ogg|mov)$/i.test(file),
    );
    expect(protectedVideoFiles).toEqual([]);

    const indexHtml = fs.readFileSync(
      path.join(ASSETS_DIR, "index.html"),
      "utf8",
    );
    expect(indexHtml).toContain("Protected content");
    const unlockHtml = fs.readFileSync(
      path.join(ASSETS_DIR, "unlock/post/protected-demo/index.html"),
      "utf8",
    );
    expect(unlockHtml).not.toContain("passwordHash");
    expect(unlockHtml).not.toContain("SECRET_PROTECTED_BODY_MARKER");

    const sitemapFiles = collectFiles(ASSETS_DIR).filter((file) =>
      /sitemap.*\.xml$/.test(file),
    );
    expect(sitemapFiles.length).toBeGreaterThan(0);
    for (const file of sitemapFiles) {
      const xml = fs.readFileSync(file, "utf8");
      expect(xml).not.toContain("/unlock/");
      expect(xml).not.toContain("protected-demo");
    }

    const rss = fs.readFileSync(path.join(ASSETS_DIR, "rss.xml"), "utf8");
    expect(rss).not.toContain("Protected Demo Post");
    expect(rss).not.toContain("SECRET_DESCRIPTION_POST");
  });

  it("keeps existing deployed pages working", async () => {
    const routes: Array<[string, string]> = [
      ["/", "Mizuki Blog"],
      ["/2", "Mizuki Blog"],
      ["/about", "About"],
      ["/archive", "Archive"],
      ["/categories", "Categories"],
      ["/tags", "Tags"],
      ["/series", "Series"],
      ["/timeline", "Timeline"],
      ["/gallery", "Gallery"],
      ["/gallery/sample-album", "Sample Album"],
      ["/posts/first-post", "First Post"],
      ["/rss.xml", "<rss"],
      ["/robots.txt", "Sitemap:"],
      ["/sitemap-index.xml", "<sitemapindex"],
    ];
    for (const [pathname, marker] of routes) {
      const response = await server.fetch(pathname);
      expect(response.status, pathname).toBe(200);
      expect(await response.text(), pathname).toContain(marker);
    }
  });
});

describe("unlock endpoint, session, and verifier contract", () => {
  it("unlocks a protected post, sets a hardened session cookie, and grants access", async () => {
    const response = await unlockRequest();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      redirect: "/posts/protected-demo",
    });

    const cookie = sessionCookie(response);
    expect(cookie).not.toBeNull();
    expect(cookie!.header).toContain("__Host-mizuki-session=");
    expect(cookie!.header).toMatch(/HttpOnly/i);
    expect(cookie!.header).toMatch(/Secure/i);
    expect(cookie!.header).toMatch(/SameSite=Lax/i);
    expect(cookie!.header).toMatch(/Path=\//);
    expect(cookie!.header).toContain("Max-Age=604800");
    expect(cookie!.header).not.toMatch(/Domain=/i);
    expect(cookie!.value).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );

    expect(turnstileRequests).toBe(1);
    expect(verifierRequests).toHaveLength(1);
    const captured = verifierRequests[0]!;
    expect(captured.url).toBe(VERIFY_URL);
    expect(captured.body).toBe(
      JSON.stringify({
        slug: "protected-demo",
        password: TEST_PASSWORD,
        passwordHash: readProtectedHash("post"),
        clientIp: "203.0.113.5",
      }),
    );
    expect(captured.headers.get("content-type")).toBe("application/json");
    expect(captured.headers.get("x-vercel-protection-bypass")).toBe(
      "vercel-bypass-test",
    );
    const timestamp = captured.headers.get("x-verify-timestamp");
    const nonce = captured.headers.get("x-verify-nonce");
    const signature = captured.headers.get("x-verify-signature");
    expect(timestamp).toMatch(/^\d{1,12}$/);
    expect(nonce).toMatch(/^[A-Za-z0-9_-]{22,128}$/);
    expect(signature).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const canonical = buildVerifierCanonicalString({
      timestamp: timestamp!,
      nonce: nonce!,
      verifyPath: "coroner5456",
      verifyHost: "example.test",
      bodySha256Hex: await sha256Hex(captured.body),
    });
    expect(
      await hmacSha256Base64Url(
        decodeBase64Strict(SECRETS.AUTH_HMAC_SECRET!)!,
        canonical,
      ),
    ).toBe(signature);

    const protectedResponse = await fetchProtected(
      "/posts/protected-demo",
      cookie!.pair,
    );
    expect(protectedResponse.status).toBe(200);
    expect(protectedResponse.headers.get("cache-control")).toBe(
      "private, max-age=60",
    );
    expect(protectedResponse.headers.get("vary")).toBe("Cookie");
    expect(protectedResponse.headers.get("x-robots-tag")).toBe(
      "noindex, nofollow, noarchive",
    );
    expect(protectedResponse.headers.get("cloudflare-cdn-cache-control")).toBe(
      "no-store",
    );
    const html = await protectedResponse.text();
    expect(html).toContain("SECRET_PROTECTED_BODY_MARKER");
    expect(html).toContain("Protected Demo Post");
    expect(html).not.toContain("passwordHash");
    expect(html).toContain("/media/post/protected-demo/cover.webp");
    expect(html).toContain("/media/post/protected-demo/body.webp");
    expect(html).toContain("/media/post/protected-demo/clip.mp4");
    expect(html).not.toContain("/_astro/clip");
    expect(html).not.toContain("SECRET_PROTECTED_ASSET_POST_COVER");
    expect(html).not.toContain("SECRET_PROTECTED_ASSET_POST_BODY");
  });

  it("rotates the session on gallery unlock while preserving userId grants", async () => {
    const postResponse = await unlockRequest();
    const postCookie = sessionCookie(postResponse)!;
    expect(postResponse.status).toBe(200);

    const galleryResponse = await unlockRequest({
      headers: { cookie: postCookie.pair },
      payload: { type: "gallery" },
    });
    expect(galleryResponse.status).toBe(200);
    expect(await galleryResponse.json()).toEqual({
      ok: true,
      redirect: "/gallery/protected-demo",
    });
    const rotated = sessionCookie(galleryResponse)!;
    expect(rotated.value).not.toBe(postCookie.value);

    const galleryAllowed = await fetchProtected(
      "/gallery/protected-demo",
      rotated.pair,
    );
    expect(galleryAllowed.status).toBe(200);
    const galleryHtml = await galleryAllowed.text();
    expect(galleryHtml).toContain("SECRET_PROTECTED_GALLERY_BODY_MARKER");
    expect(galleryHtml).toContain("/media/gallery/protected-demo/cover.webp");
    expect(galleryHtml).toContain("/media/gallery/protected-demo/body.webp");
    expect(galleryHtml).not.toContain("SECRET_PROTECTED_ASSET_GALLERY_COVER");
    expect(galleryHtml).not.toContain("SECRET_PROTECTED_ASSET_GALLERY_BODY");

    const postAllowedAgain = await fetchProtected(
      "/posts/protected-demo",
      rotated.pair,
    );
    expect(postAllowedAgain.status).toBe(200);
    expect(await postAllowedAgain.text()).toContain(
      "SECRET_PROTECTED_BODY_MARKER",
    );

    const galleryMedia = await server.fetch(
      "/media/gallery/protected-demo/cover.webp",
      { redirect: "manual", headers: { cookie: rotated.pair } },
    );
    expect(galleryMedia.status).toBe(200);
    expect(galleryMedia.headers.get("content-type")).toBe("image/webp");
    expect(new Uint8Array(await galleryMedia.arrayBuffer())).toEqual(
      new Uint8Array(
        fs.readFileSync(
          path.join(REPO_ROOT, "src/content/gallery/protected-demo/cover.webp"),
        ),
      ),
    );
  });

  it("maps invalid password, Turnstile failure, and verifier failures generically", async () => {
    const wrong = await unlockRequest({
      payload: { password: "WrongPass123!" },
    });
    expect(wrong.status).toBe(200);
    expect(await wrong.json()).toEqual({ ok: false, error: "invalid" });
    expect(sessionCookie(wrong)).toBeNull();

    const beforeTurnstileFail = verifierRequests.length;
    const badTurnstile = await unlockRequest({
      payload: { turnstileToken: "fail-turnstile" },
    });
    expect(badTurnstile.status).toBe(200);
    expect(await badTurnstile.json()).toEqual({ ok: false, error: "invalid" });
    expect(verifierRequests.length).toBe(beforeTurnstileFail);

    const rateLimited = await unlockRequest({
      payload: { password: "RateLimitPass1" },
    });
    expect(rateLimited.status).toBe(429);
    expect(await rateLimited.json()).toEqual({
      ok: false,
      error: "rate_limited",
    });

    for (const password of [
      "Unavailable1",
      "ReplayPass123!",
      "RedirectPass1",
      "NetworkError1",
    ]) {
      const response = await unlockRequest({
        payload: { type: "gallery", password },
      });
      expect(response.status, password).toBe(503);
      const body = await response.text();
      expect(body).toContain("unavailable");
      expect(body).not.toContain("errcode");
      expect(body).not.toContain("REPLAY_DETECTED");
    }
  });

  it("validates input, IP, origin, body size, and unknown targets", async () => {
    const wrongType = await unlockRequest({
      headers: { "content-type": "text/plain" },
    });
    expect(wrongType.status).toBe(400);
    expect(await wrongType.json()).toEqual({ ok: false, error: "invalid" });

    const wrongOrigin = await unlockRequest({
      headers: { origin: "https://evil.test" },
    });
    expect(wrongOrigin.status).toBe(403);

    const missingOrigin = await unlockRequest({ omitOrigin: true });
    expect(missingOrigin.status).toBe(403);

    const invalidIp = await unlockRequest({
      headers: { "cf-connecting-ip": "not-an-ip" },
    });
    expect(invalidIp.status).toBe(503);

    const oversized = await unlockRequest({ rawBody: "x".repeat(5000) });
    expect(oversized.status).toBe(413);

    const malformed = await unlockRequest({ rawBody: "{not-json" });
    expect(malformed.status).toBe(400);

    const extraField = await unlockRequest({
      payload: { extra: "nope" },
    });
    expect(extraField.status).toBe(400);

    const unknown = await unlockRequest({
      payload: { slug: "does-not-exist" },
    });
    expect(unknown.status).toBe(200);
    expect(await unknown.json()).toEqual({ ok: false, error: "invalid" });
    expect(turnstileRequests).toBe(0);
    expect(verifierRequests).toHaveLength(0);
  });

  it("serves a placeholder until authorized, then streams private R2 object bytes", async () => {
    const placeholder = await server.fetch(
      "/media/post/protected-demo/body.webp",
      { redirect: "manual" },
    );
    expect(placeholder.status).toBe(200);
    expect(placeholder.headers.get("content-type")).toBe("image/webp");
    expect(placeholder.headers.get("cache-control")).toBe("no-store");
    expect(placeholder.headers.get("x-robots-tag")).toBe(
      "noindex, nofollow, noarchive",
    );
    const placeholderBody = new Uint8Array(await placeholder.arrayBuffer());
    expect(new TextDecoder().decode(placeholderBody.slice(0, 4))).toBe("RIFF");
    expect(new TextDecoder().decode(placeholderBody.slice(8, 12))).toBe("WEBP");
    expect(Buffer.from(placeholderBody).toString("latin1")).not.toContain(
      "SECRET_PROTECTED_ASSET",
    );

    const svgPlaceholder = await server.fetch(
      "/media/post/protected-demo/cover.svg",
      { redirect: "manual" },
    );
    expect(svgPlaceholder.status).toBe(200);
    expect(svgPlaceholder.headers.get("content-type")).toBe("image/webp");
    const svgBody = new Uint8Array(await svgPlaceholder.arrayBuffer());
    expect(new TextDecoder().decode(svgBody.slice(0, 4))).toBe("RIFF");
    expect(new TextDecoder().decode(svgBody.slice(8, 12))).toBe("WEBP");

    const unknownAsset = await server.fetch(
      "/media/post/protected-demo/missing.webp",
      { redirect: "manual" },
    );
    expect(unknownAsset.status).toBe(200);
    expect(unknownAsset.headers.get("content-type")).toBe("image/webp");
    expect(
      Buffer.from(await unknownAsset.arrayBuffer()).toString("latin1"),
    ).not.toContain("SECRET_PROTECTED_ASSET");

    const wrongType = await server.fetch(
      "/media/page/protected-demo/body.webp",
      { redirect: "manual" },
    );
    expect(wrongType.status).toBe(200);
    expect(wrongType.headers.get("content-type")).toBe("image/webp");

    const unlock = await unlockRequest();
    expect(unlock.status).toBe(200);
    const cookie = sessionCookie(unlock)!;

    const media = await server.fetch("/media/post/protected-demo/body.webp", {
      redirect: "manual",
      headers: { cookie: cookie.pair },
    });
    expect(media.status).toBe(200);
    expect(media.headers.get("content-type")).toBe("image/webp");
    expect(media.headers.get("content-disposition")).toBe("inline");
    expect(media.headers.get("cache-control")).toBe("private, max-age=60");
    expect(media.headers.get("vary")).toBe("Cookie");
    expect(media.headers.get("cloudflare-cdn-cache-control")).toBe("no-store");
    expect(media.headers.get("x-robots-tag")).toBe(
      "noindex, nofollow, noarchive",
    );
    expect(media.headers.get("x-content-type-options")).toBe("nosniff");
    expect(media.headers.get("etag")).toBeTruthy();
    expect(new Uint8Array(await media.arrayBuffer())).toEqual(
      TEST_POST_BODY_WEBP,
    );

    const svgAuthorized = await server.fetch(
      "/media/post/protected-demo/cover.svg",
      { redirect: "manual", headers: { cookie: cookie.pair } },
    );
    expect(svgAuthorized.status).toBe(200);
    expect(svgAuthorized.headers.get("content-type")).toBe("image/webp");

    const directPrefix = await server.fetch(
      "/_protected-assets/post/protected-demo/body.webp",
    );
    expect(
      Buffer.from(await directPrefix.arrayBuffer()).toString("latin1"),
    ).not.toContain("SECRET_PROTECTED_ASSET");
  });

  it("serves byte ranges for authorized protected video assets", async () => {
    const videoUrl = "/media/post/protected-demo/clip.mp4";
    const placeholder = await server.fetch(videoUrl, {
      redirect: "manual",
      headers: { range: "bytes=0-9" },
    });
    expect(placeholder.status).toBe(200);
    expect(placeholder.headers.get("content-type")).toBe("image/webp");

    const unlock = await unlockRequest();
    expect(unlock.status).toBe(200);
    const cookie = sessionCookie(unlock)!;

    const full = await server.fetch(videoUrl, {
      redirect: "manual",
      headers: { cookie: cookie.pair },
    });
    expect(full.status).toBe(200);
    expect(full.headers.get("content-type")).toBe("video/mp4");
    expect(full.headers.get("accept-ranges")).toBe("bytes");
    expect(full.headers.get("content-length")).toBe(
      String(TEST_VIDEO_BYTES.byteLength),
    );
    expect(new Uint8Array(await full.arrayBuffer())).toEqual(TEST_VIDEO_BYTES);

    const partial = await server.fetch(videoUrl, {
      redirect: "manual",
      headers: { cookie: cookie.pair, range: "bytes=0-9" },
    });
    expect(partial.status).toBe(206);
    expect(partial.headers.get("content-type")).toBe("video/mp4");
    expect(partial.headers.get("content-range")).toBe(
      `bytes 0-9/${TEST_VIDEO_BYTES.byteLength}`,
    );
    expect(partial.headers.get("content-length")).toBe("10");
    expect(partial.headers.get("accept-ranges")).toBe("bytes");
    expect(new Uint8Array(await partial.arrayBuffer())).toEqual(
      TEST_VIDEO_BYTES.subarray(0, 10),
    );

    const unsatisfiable = await server.fetch(videoUrl, {
      redirect: "manual",
      headers: {
        cookie: cookie.pair,
        range: `bytes=${TEST_VIDEO_BYTES.byteLength}-`,
      },
    });
    expect(unsatisfiable.status).toBe(416);
    expect(unsatisfiable.headers.get("content-range")).toBe(
      `bytes */${TEST_VIDEO_BYTES.byteLength}`,
    );
  });

  it("enforces the per-IP and per-slug Workers Rate Limiting binding", async () => {
    let sawRateLimit = false;
    for (let index = 0; index < 8; index += 1) {
      const turnstileBefore = turnstileRequests;
      const verifierBefore = verifierRequests.length;
      const response = await unlockRequest({
        headers: { "cf-connecting-ip": "203.0.113.10" },
        payload: { password: "WrongPass123!" },
      });
      if (response.status === 429) {
        sawRateLimit = true;
        expect(await response.json()).toEqual({
          ok: false,
          error: "rate_limited",
        });
        expect(turnstileRequests).toBe(turnstileBefore + 1);
        expect(verifierRequests.length).toBe(verifierBefore);
        break;
      }
      expect(response.status).toBe(200);
    }
    expect(sawRateLimit).toBe(true);
    expect(verifierRequests.length).toBe(5);

    const verifierBeforeOtherIp = verifierRequests.length;
    const otherIp = await unlockRequest({
      headers: { "cf-connecting-ip": "203.0.113.11" },
    });
    expect(otherIp.status).toBe(200);
    expect(await otherIp.json()).toEqual({
      ok: true,
      redirect: "/posts/protected-demo",
    });
    expect(verifierRequests.length).toBe(verifierBeforeOtherIp + 1);
  });

  it("does not consume limiter budget for Turnstile failures", async () => {
    for (let index = 0; index < 6; index += 1) {
      const response = await unlockRequest({
        payload: { turnstileToken: "fail-turnstile" },
      });
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ ok: false, error: "invalid" });
      expect(verifierRequests).toHaveLength(0);
    }
    expect(turnstileRequests).toBe(6);

    const valid = await unlockRequest();
    expect(valid.status).toBe(200);
    expect(await valid.json()).toEqual({
      ok: true,
      redirect: "/posts/protected-demo",
    });
    expect(verifierRequests).toHaveLength(1);
  });

  it("does not consume limiter budget for invalid schema, origin, or oversized bodies", async () => {
    for (let index = 0; index < 6; index += 1) {
      expect(
        (
          await unlockRequest({
            headers: { origin: "https://evil.test" },
          })
        ).status,
      ).toBe(403);
      expect((await unlockRequest({ rawBody: "x".repeat(5000) })).status).toBe(
        413,
      );
      expect((await unlockRequest({ payload: { extra: "nope" } })).status).toBe(
        400,
      );
    }
    expect(turnstileRequests).toBe(0);
    expect(verifierRequests).toHaveLength(0);

    const valid = await unlockRequest();
    expect(valid.status).toBe(200);
    expect(await valid.json()).toEqual({
      ok: true,
      redirect: "/posts/protected-demo",
    });
  });
});
