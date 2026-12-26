type PagesContext = {
  env: { ASSETS: { fetch: (input: URL | string) => Promise<Response> } };
  next: () => Promise<Response>;
  passThroughOnException: () => void;
  request: Request;
};

const MARKDOWN_PAGES = new Set(["/", "/cv", "/cv/"]);
const MARKDOWN_TYPE = "text/markdown; charset=utf-8";

const NOT_FOUND_MARKDOWN = `# 404: Page not found

There is no page at this address on Eugene Mirotin's CV site.

- [Home](https://cv.mirotin.online/)
- [CV](https://cv.mirotin.online/cv/) ([Markdown](https://cv.mirotin.online/cv.md))
- [Site guide for agents](https://cv.mirotin.online/llms.txt)
- [Sitemap](https://cv.mirotin.online/sitemap.xml)
`;

export async function onRequest(context: PagesContext) {
  context.passThroughOnException();

  const { request } = context;

  if (request.method !== "GET" && request.method !== "HEAD") {
    return context.next();
  }

  const url = new URL(request.url);
  const wantsMarkdown = prefersMarkdown(request.headers.get("accept"));

  if (wantsMarkdown && MARKDOWN_PAGES.has(url.pathname)) {
    const cv = await context.env.ASSETS.fetch(new URL("/cv.md", url));

    if (cv.ok) {
      return markdownResponse(request, await cv.text(), 200);
    }
  }

  const response = await context.next();

  if (wantsMarkdown && response.status === 404) {
    return markdownResponse(request, NOT_FOUND_MARKDOWN, 404);
  }

  if (!response.headers.get("content-type")?.includes("text/html")) {
    return response;
  }

  const negotiated = new Response(response.body, response);
  negotiated.headers.append("Vary", "Accept");
  return negotiated;
}

/** True when Markdown is explicitly accepted at least as strongly as HTML. */
export function prefersMarkdown(accept: string | null) {
  const markdown = getQuality(accept, "text/markdown");
  return markdown > 0 && markdown >= getQuality(accept, "text/html");
}

function getQuality(accept: string | null, type: string) {
  for (const entry of (accept ?? "").toLowerCase().split(",")) {
    const [name, ...params] = entry.split(";").map((part) => part.trim());

    if (name === type) {
      const quality = Number(params.find((param) => param.startsWith("q="))?.slice(2) ?? 1);
      return Number.isNaN(quality) ? 0 : quality;
    }
  }

  return 0;
}

function markdownResponse(request: Request, body: string, status: number) {
  return new Response(request.method === "HEAD" ? null : body, {
    headers: {
      "Cache-Control": "public, max-age=0, must-revalidate",
      "Content-Type": MARKDOWN_TYPE,
      Vary: "Accept",
    },
    status,
  });
}
