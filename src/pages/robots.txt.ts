import type { APIRoute } from "astro";

export const GET: APIRoute = () => {
  const site = import.meta.env.SITE;
  const sitemapUrl = new URL("sitemap-index.xml", site).href;

  const robotsTxt = `User-agent: *
Disallow: /_astro/

Sitemap: ${sitemapUrl}
`.trim();

  return new Response(robotsTxt, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
};
