import rss from "@astrojs/rss";
import type { APIRoute } from "astro";
import { siteConfig } from "@/config";
import { getSortedPosts } from "@utils/content-utils";

export const GET: APIRoute = async (context) => {
  const posts = (await getSortedPosts()).filter((post) => !post.data.protected);

  return rss({
    title: siteConfig.title,
    description: siteConfig.description || siteConfig.subtitle,
    site: context.site ?? "https://example.com",
    items: posts.map((post) => ({
      title: post.data.title,
      pubDate: post.data.published,
      description: post.data.description || "",
      link: `/posts/${post.data.slug}`,
    })),
  });
};
