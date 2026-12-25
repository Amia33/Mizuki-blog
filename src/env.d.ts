declare const __BUILD_NODE_VERSION__: string;

declare module "*.mdx?raw" {
  const content: string;
  export default content;
}

type Runtime = import("@astrojs/cloudflare").Runtime<Env>;

declare namespace App {
  type Locals = Runtime;
}
