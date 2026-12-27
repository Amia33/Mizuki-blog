import { bindings } from "cf/config";
import { createTestServer } from "@cloudflare/test-server";
import { HttpResponse, http } from "msw";
import { setupServer } from "msw/node";

const TEST_SECRET_BYTES = Buffer.alloc(32, 0x22);
const SECRETS = {
  AUTH_HMAC_SECRET: TEST_SECRET_BYTES.toString("base64"),
  VERCEL_VERIFY_URL: "https://example.test/coroner5456",
  VERCEL_VERIFY_HOST: "example.test",
  VERCEL_PROTECTION_BYPASS: "vercel-bypass-test",
  TURNSTILE_SECRET: "turnstile-secret-test",
};

function mockSecretWorker(name, value) {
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
  ...Object.fromEntries(
    secretNames.map((name) => [
      name,
      bindings.worker({ worker: `mock-${name.toLowerCase()}` }),
    ]),
  ),
};

const network = setupServer(
  http.post(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    async () => HttpResponse.json({ success: true }),
  ),
  http.post("https://example.test/coronepath", async () =>
    HttpResponse.json({ valid: true }),
  ),
  http.post("https://example.test/coroner5456", async ({ request }) => {
    const body = await request.text();
    const parsed = JSON.parse(body);
    if (parsed.password === "WrongPass123!") {
      return HttpResponse.json({ valid: false, errcode: "INVALID_PASSWORD" });
    }
    return HttpResponse.json({ valid: true });
  }),
);

network.listen({ onUnhandledRequest: "bypass" });

const server = createTestServer({
  workers: [
    { projectDir: ".", envOverrides },
    ...secretNames.map((name) =>
      mockSecretWorker(`mock-${name.toLowerCase()}`, SECRETS[name]),
    ),
  ],
  remoteBindings: false,
});

const { url } = await server.listen();
const worker = server.getWorker("mizuki-blog");
await worker.applyD1Migrations("AUTH_DB");
console.log(`E2E_URL=${url.href}`);
console.log("E2E_READY");

async function shutdown() {
  try {
    await server.close();
  } finally {
    network.close();
    process.exit(0);
  }
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
setInterval(() => {}, 60_000);
