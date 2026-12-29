import { describe, expect, it } from "vitest";
import {
  getGalleryDisplay,
  getPostDisplay,
  getPostDisplayTitle,
} from "@utils/protected-display";

describe("protected list display metadata", () => {
  it("returns placeholders for protected posts and hides real metadata", () => {
    const display = getPostDisplay({
      data: {
        slug: "protected-demo",
        protected: true,
        title: "SECRET_TITLE",
        description: "SECRET_DESCRIPTION",
        tags: ["secret-tag"],
        category: "Secret Category",
        image: "./secret-cover.jpg",
      },
    });
    expect(display).toEqual({
      title: "Protected content",
      description: "This content is protected and requires a password to view.",
      tags: ["protected"],
      category: "",
      cover: "/images/protected-cover.webp",
      isProtected: true,
      slug: "protected-demo",
    });
    expect(JSON.stringify(display)).not.toContain("SECRET_");
    expect(JSON.stringify(display)).not.toContain("secret-tag");
    expect(JSON.stringify(display)).not.toContain("secret-cover");
    expect(
      getPostDisplayTitle({
        data: { title: "SECRET_TITLE", protected: true },
      }),
    ).toBe("Protected content");
  });

  it("returns placeholders for protected galleries and passes public entries through", () => {
    const protectedGallery = getGalleryDisplay({
      data: {
        slug: "protected-gallery",
        protected: true,
        title: "SECRET_GALLERY_TITLE",
        description: "SECRET_GALLERY_DESCRIPTION",
        tags: ["secret-gallery-tag"],
        cover: "./secret.jpg",
      },
    });
    expect(protectedGallery.isProtected).toBe(true);
    expect(JSON.stringify(protectedGallery)).not.toContain("SECRET_");
    expect(JSON.stringify(protectedGallery)).not.toContain(
      "secret-gallery-tag",
    );

    const publicPost = getPostDisplay({
      data: {
        slug: "public-post",
        protected: false,
        title: "Public title",
        description: "Public description",
        tags: ["public-tag"],
        category: "Public category",
        image: "./cover.jpg",
      },
    });
    expect(publicPost).toEqual({
      title: "Public title",
      description: "Public description",
      tags: ["public-tag"],
      category: "Public category",
      cover: "./cover.jpg",
      isProtected: false,
      slug: "public-post",
    });
    expect(getPostDisplayTitle({ data: { title: "Public title" } })).toBe(
      "Public title",
    );
  });
});
