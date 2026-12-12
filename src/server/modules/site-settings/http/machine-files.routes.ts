/** robots.txt, llms.txt and the sitemap index (spec 08 §5, public routes): no session, cached reads. */

const TEXT = "text/plain; charset=utf-8";
const XML = "application/xml; charset=utf-8";

function fileHandler(load: () => Promise<string>, contentType: string) {
  return async function GET(request: Request): Promise<Response> {
    // Reading the request makes Next.js answer at request time: a build has no database (ADR 015).
    request.headers.get("accept");
    return new Response(await load(), { headers: { "Content-Type": contentType, "Cache-Control": "public, max-age=300" } });
  };
}

/** GET /robots.txt */
export const createRobotsTxtHandler = (load: () => Promise<string>) => fileHandler(load, TEXT);
/** GET /llms.txt */
export const createLlmsTxtHandler = (load: () => Promise<string>) => fileHandler(load, TEXT);
/** GET /sitemap.xml: the index of each language's sitemaps. */
export const createSitemapIndexHandler = (load: () => Promise<string>) => fileHandler(load, XML);
