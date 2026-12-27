function plainNotFound(): Response {
  return new Response("Not Found", {
    status: 404,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export async function renderNotFound(
  assets: Fetcher,
  requestUrl: URL,
): Promise<Response> {
  try {
    const assetResponse = await assets.fetch(new URL("/404.html", requestUrl));
    if (assetResponse.ok) {
      return new Response(await assetResponse.text(), {
        status: 404,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }
  } catch {
    return plainNotFound();
  }

  return plainNotFound();
}
