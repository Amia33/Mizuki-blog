import { describe, expect, it } from "vitest";
import { sanitizePagefindExcerpt } from "@utils/search-excerpt";

describe("sanitizePagefindExcerpt", () => {
  it("preserves Pagefind mark tags", () => {
    expect(sanitizePagefindExcerpt("find <mark>foo</mark> bar")).toBe(
      "find <mark>foo</mark> bar",
    );
    expect(sanitizePagefindExcerpt("<mark>a</mark> and <mark>b</mark>")).toBe(
      "<mark>a</mark> and <mark>b</mark>",
    );
  });

  it("escapes HTML and unexpected attributes", () => {
    expect(
      sanitizePagefindExcerpt(
        "<img src=x onerror=alert(1)><script>alert(2)</script>",
      ),
    ).toBe(
      "&lt;img src=x onerror=alert(1)&gt;&lt;script&gt;alert(2)&lt;/script&gt;",
    );
    expect(sanitizePagefindExcerpt('<mark onclick="evil()">foo</mark>')).toBe(
      "&lt;mark onclick=&quot;evil()&quot;&gt;foo&lt;/mark&gt;",
    );
    expect(sanitizePagefindExcerpt("a & b \"quoted\" 'text'")).toBe(
      "a &amp; b &quot;quoted&quot; &#39;text&#39;",
    );
  });
});
