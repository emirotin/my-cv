/// <reference types="vite/client" />

declare module "*.md?raw" {
  const content: string;
  export default content;
}

/** Rendered at build time by the `markdown-html` plugin in vite.config.ts. */
declare module "*.md?html" {
  const content: import("./lib/markdown").MarkdownResult;
  export default content;
}
