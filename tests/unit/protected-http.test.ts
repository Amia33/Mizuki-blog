import { describe, expect, it } from "vitest";
import { readBoundedText } from "@utils/protected-http";

function streamRequest(
  chunks: Uint8Array[],
  headers: Record<string, string> = {},
): { request: Request; cancelled: () => boolean } {
  let cancelled = false;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      const next = chunks.shift();
      if (next) controller.enqueue(next);
      else controller.close();
    },
    cancel() {
      cancelled = true;
    },
  });
  const request = new Request("https://example.test/api/unlock", {
    method: "POST",
    headers,
    body: stream,
    duplex: "half",
  } as RequestInit);
  return { request, cancelled: () => cancelled };
}

describe("readBoundedText", () => {
  it("rejects oversized content-length immediately without reading", async () => {
    const { request, cancelled } = streamRequest([], {
      "content-length": "10",
    });
    const result = await readBoundedText(request, 5);
    expect(result).toEqual({ ok: false, reason: "too_large" });
    expect(cancelled()).toBe(true);

    const invalidLength = new Request("https://example.test", {
      method: "POST",
      headers: { "content-length": "abc" },
      body: "hello",
    });
    expect(await readBoundedText(invalidLength, 10)).toEqual({
      ok: false,
      reason: "invalid",
    });
  });

  it("rejects chunked bodies that exceed the limit mid-stream and cancels the reader", async () => {
    const { request, cancelled } = streamRequest([
      new TextEncoder().encode("abc"),
      new TextEncoder().encode("def"),
    ]);
    expect(await readBoundedText(request, 5)).toEqual({
      ok: false,
      reason: "too_large",
    });
    expect(cancelled()).toBe(true);
  });

  it("accepts exact limit and decodes split UTF-8 sequences", async () => {
    const encoded = new TextEncoder().encode("héllo");
    const { request } = streamRequest([encoded.slice(0, 2), encoded.slice(2)]);
    const result = await readBoundedText(request, encoded.byteLength);
    expect(result).toEqual({ ok: true, text: "héllo" });
  });

  it("rejects invalid UTF-8 and missing bodies", async () => {
    const { request } = streamRequest([new Uint8Array([0xff, 0xfe])]);
    expect(await readBoundedText(request, 10)).toEqual({
      ok: false,
      reason: "invalid",
    });

    const noBody = new Request("https://example.test", { method: "GET" });
    expect(await readBoundedText(noBody, 10)).toEqual({
      ok: false,
      reason: "invalid",
    });
  });
});
