import { defineHastPlugin } from "satteri";

function encodeBase64(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

export function satteriEmailProtection() {
  return defineHastPlugin({
    name: "satteri-email-protection",
    element: {
      filter: ["a"],
      visit(node, ctx) {
        const href = node.properties?.href;
        if (typeof href !== "string" || !href.startsWith("mailto:")) {
          return;
        }
        const email = href.slice("mailto:".length);
        ctx.setProperty(node, "href", "#");
        ctx.setProperty(node, "dataEncodedEmail", encodeBase64(email));
      },
    },
  });
}
