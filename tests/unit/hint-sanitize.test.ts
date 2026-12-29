import { markdownToHtml } from "satteri";
import { describe, expect, it } from "vitest";
import { satteriHintSanitize } from "@plugins/satteri-hint-sanitize";

function render(markdown: string): string {
  return markdownToHtml(markdown, {
    hastPlugins: [satteriHintSanitize()],
  }).html;
}

describe("satteriHintSanitize", () => {
  it("removes raw script and image HTML", () => {
    const html = render(
      'Hello <script>alert(1)</script> <img src=x onerror="alert(2)">',
    );
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("onerror");
    expect(html).toContain("<p>");
  });

  it("neutralizes javascript links and keeps safe links", () => {
    const filtered = render("[bad](javascript:alert(1))");
    expect(filtered).not.toContain("javascript:");
    expect(filtered).toContain('href="#"');

    const external = render("[link](https://example.com)");
    expect(external).toContain('href="https://example.com"');
    expect(external).toContain('rel="noopener noreferrer"');

    const mail = render("[mail](mailto:test@example.com)");
    expect(mail).toContain('href="mailto:test@example.com"');

    const rootRelative = render("[home](/posts/hello)");
    expect(rootRelative).toContain('href="/posts/hello"');

    const protocolRelative = render("[evil](//evil.example)");
    expect(protocolRelative).toContain('href="#"');
  });

  it("preserves safe formatting and code blocks", () => {
    expect(render("**bold** and *em*").trim()).toBe(
      "<p><strong>bold</strong> and <em>em</em></p>",
    );
    const code = render("```js\nconst value = 1;\n```");
    expect(code).toContain("<pre><code");
    expect(code).toContain("const value = 1;");
    expect(render("- one\n- two").replace(/\n/g, "")).toContain(
      "<ul><li>one</li><li>two</li></ul>",
    );
  });

  it("strips comments and disallowed elements without emitting handlers", () => {
    const html = render(
      '<!-- secret -->\n\n# Heading\n\n<div onclick="evil()">text</div>',
    );
    expect(html).not.toContain("<!--");
    expect(html).not.toContain("<h1");
    expect(html).not.toContain("<div");
    expect(html).not.toContain("onclick");
    expect(html).toContain("Heading");
  });
});
