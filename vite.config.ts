import { readFileSync } from "node:fs";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { type Plugin, defineConfig } from "vite";
import { renderMarkdown } from "./src/lib/markdown.ts";

/** Renders `*.md?html` imports at build time, keeping the Markdown parser out of the browser. */
function markdownHtml(): Plugin {
  return {
    name: "markdown-html",
    enforce: "pre",
    load: {
      filter: { id: /\.md\?html$/ },
      async handler(id) {
        const file = id.replace(/\?html$/, "");

        this.addWatchFile(file);

        return {
          code: `export default ${JSON.stringify(await renderMarkdown(readFileSync(file, "utf8")))}`,
          moduleType: "js",
        };
      },
    },
  };
}

/** Publishes the CV at stable URLs, as Markdown and PDF, for agents and links. */
function publishCvFiles(): Plugin {
  const cvDir = path.resolve(import.meta.dirname, "cv");

  return {
    name: "publish-cv-files",
    apply: "build",
    applyToEnvironment: (environment) => environment.name === "client",
    generateBundle() {
      const markdown = readFileSync(path.join(cvDir, "cv.md"), "utf8");

      this.emitFile({
        fileName: "cv.md",
        source: markdown.replaceAll("](/", "](https://cv.mirotin.online/"),
        type: "asset",
      });
      this.emitFile({
        fileName: "eugene_mirotin_cv.pdf",
        source: readFileSync(path.join(cvDir, "eugene_mirotin_cv.pdf")),
        type: "asset",
      });
    },
  };
}

export default defineConfig({
  server: {
    port: 3000,
  },
  plugins: [
    markdownHtml(),
    tanstackStart({
      prerender: {
        enabled: true,
        autoStaticPathsDiscovery: false,
        crawlLinks: false,
        failOnError: true,
      },
      pages: [
        {
          path: "/",
          prerender: {
            enabled: true,
            outputPath: "/index.html",
          },
        },
        {
          path: "/cv",
          prerender: {
            enabled: true,
            outputPath: "/cv/index.html",
          },
        },
      ],
    }),
    tailwindcss(),
    viteReact(),
    publishCvFiles(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
});
