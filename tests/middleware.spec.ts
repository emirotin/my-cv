import { expect, test } from "@playwright/test";
import { onRequest, prefersMarkdown } from "../functions/_middleware";

test("Markdown is served only when explicitly preferred", () => {
  expect(prefersMarkdown("text/markdown")).toBe(true);
  expect(prefersMarkdown("text/markdown, text/html;q=0.8")).toBe(true);
  expect(prefersMarkdown("text/html, text/markdown;q=0.5")).toBe(false);
  expect(prefersMarkdown("text/markdown;q=0")).toBe(false);
  expect(prefersMarkdown("text/html,*/*;q=0.8")).toBe(false);
  expect(prefersMarkdown("*/*")).toBe(false);
  expect(prefersMarkdown(null)).toBe(false);
});

test("home page negotiates Markdown and HTML", async () => {
  const markdown = await run("/", "text/markdown", 200);
  expect(markdown.headers.get("content-type")).toContain("text/markdown");
  expect(markdown.headers.get("vary")).toBe("Accept");
  expect(await markdown.text()).toBe("# CV");

  const html = await run("/", "text/html", 200);
  expect(html.headers.get("content-type")).toContain("text/html");
  expect(html.headers.get("vary")).toContain("Accept");
});

test("missing pages stay 404 in both formats", async () => {
  const markdown = await run("/missing", "text/markdown", 404);
  expect(markdown.status).toBe(404);
  expect(await markdown.text()).toContain("llms.txt");
  expect((await run("/missing", "text/html", 404)).status).toBe(404);
});

function run(pathname: string, accept: string, status: number) {
  return onRequest({
    env: { ASSETS: { fetch: async () => new Response("# CV") } },
    next: async () =>
      new Response("<h1>Page</h1>", { headers: { "Content-Type": "text/html" }, status }),
    passThroughOnException: () => {},
    request: new Request(`https://cv.mirotin.online${pathname}`, { headers: { Accept: accept } }),
  });
}
