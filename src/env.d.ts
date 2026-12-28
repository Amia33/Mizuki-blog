declare const __BUILD_NODE_VERSION__: string;

declare module "*.mdx?raw" {
  const content: string;
  export default content;
}

declare module "photoswipe-dynamic-caption-plugin" {
  import type PhotoSwipeLightbox from "photoswipe/lightbox";

  type DynamicCaptionSlide = {
    data?: { element?: Element | null };
  };

  interface PhotoSwipeDynamicCaptionOptions {
    type?: "auto" | "below" | "aside";
    captionContent?:
      | string
      | ((
          slide: DynamicCaptionSlide,
        ) => string | HTMLElement | null | undefined);
    mobileLayoutBreakpoint?:
      number | ((pswp: unknown, plugin: unknown) => boolean);
    horizontalEdgeThreshold?: number;
    mobileCaptionOverlapRatio?: number;
    verticallyCenterImage?: boolean;
  }

  export default class PhotoSwipeDynamicCaption {
    constructor(
      lightbox: PhotoSwipeLightbox,
      options?: PhotoSwipeDynamicCaptionOptions,
    );
    destroy(): void;
  }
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
