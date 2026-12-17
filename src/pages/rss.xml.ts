import rss from "@astrojs/rss";
import type { APIContext } from "astro";
import { siteConfig } from "@siteconfig";
import { getSortedPosts } from "@utils/content-utils";
import { getPostUrlBySlug } from "@utils/url-utils";

export async function GET(context: APIContext) {
  const posts = await getSortedPosts();

  return rss({
    title: siteConfig.title,
    description: siteConfig.subtitle || siteConfig.description,
    site: context.site ?? siteConfig.siteUrl,
    items: posts.map((post) => ({
      title: post.data.title,
      pubDate: post.data.published,
      description: post.data.description || post.excerpt,
      link: getPostUrlBySlug(post.slug),
    })),
    customData: `<language>${siteConfig.lang}</language>`,
  });
}
