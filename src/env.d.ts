declare const __BUILD_NODE_VERSION__: string;

declare module "*.mdx?raw" {
  const content: string;
  export default content;
}

type Runtime = import("@astrojs/cloudflare").Runtime<Env>;

declare namespace App {
  type Locals = Runtime;
}

declare module "virtual:mizuki-public-post-images" {
  const images: Record<string, import("astro").ImageMetadata>;
  export default images;
}

declare module "virtual:mizuki-public-gallery-images" {
  export const PUBLIC_GALLERY_IMAGE_LOADERS: Record<
    string,
    () => Promise<import("astro").ImageMetadata>
  >;
}
