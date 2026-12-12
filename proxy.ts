import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { isLanguage } from "@/shared/config/languages";
import { LANGUAGE_COOKIE, savedLanguageOf } from "@/shared/routing/language-choice";
import { publishDueOnVisit, resolveArticlePath } from "@/server/composition/article-paths";
import { isRedirectCandidate, lookupRedirect } from "@/server/composition/redirect-lookup";
import { lookupDefaultLanguage } from "@/server/composition/default-language-lookup";

const ARTICLE_PATH = /^\/(ar|en)\/articles\/([a-z0-9-]{1,120})$/;

const SESSION_COOKIE = "kn_session";

/**
 * 1. Guards /dashboard/* (except /dashboard/sign-in*) when the session cookie is missing.
 *    The server layout performs the full session and permission verification.
 * 2. Sends public pages without a language prefix to the reader's saved language (`kn_lang`), or else the
 *    site's default language from Identity (R-LANG-02, spec 08 §2.15). 307: the answer depends on the reader.
 * 3. Article URLs (spec 03 §2.5): an old slug answers 301 to the new one; a removed article answers 410
 *    with the "no longer available" page; one that never existed answers 404 with the same kind of page.
 * 4. Answers old section, tag and story-file URLs with a permanent 301 (T-SEO-01, spec 04 §2.4).
 * 5. Public visits also run the scheduled-publishing backup after the response (spec 03 §2.3).
 */
export async function proxy(request: NextRequest, event: NextFetchEvent) {
  const { pathname, search } = request.nextUrl;

  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) {
    if (pathname.startsWith("/dashboard/sign-in")) return NextResponse.next();
    if (!request.cookies.get(SESSION_COOKIE)?.value) {
      const signInUrl = request.nextUrl.clone();
      signInUrl.pathname = "/dashboard/sign-in";
      signInUrl.search = pathname !== "/dashboard" ? `?next=${encodeURIComponent(pathname + search)}` : "";
      return NextResponse.redirect(signInUrl);
    }
    return NextResponse.next();
  }

  event.waitUntil(publishDueOnVisit());
  const article = ARTICLE_PATH.exec(pathname);
  if (article) return articleResponse(request, article[1] as "ar" | "en", article[2]!, search);

  const firstSegment = pathname.split("/")[1] ?? "";
  if (isLanguage(firstSegment)) {
    if (isRedirectCandidate(pathname)) {
      const toPath = await lookupRedirect(pathname);
      if (toPath) return NextResponse.redirect(new URL(`${toPath}${search}`, request.url), 301);
    }
    return NextResponse.next();
  }
  const language = savedLanguageOf(request.cookies.get(LANGUAGE_COOKIE)?.value) ?? (await lookupDefaultLanguage());
  const url = request.nextUrl.clone();
  url.pathname = `/${language}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url, 307);
}

async function articleResponse(request: NextRequest, language: "ar" | "en", slug: string, search: string): Promise<NextResponse> {
  try {
    const path = await resolveArticlePath(language, slug);
    if (path.kind === "redirect") return NextResponse.redirect(new URL(`${path.to}${search}`, request.url), 301);
    if (path.kind === "gone") return await pageWithStatus(request, `/${language}/no-longer-available`, 410);
    if (path.kind === "missing") return await pageWithStatus(request, `/${language}/article-not-found`, 404);
  } catch (error) {
    // The page itself still answers (404 when it can't find the article): a lookup failure must not take the site down.
    console.error("Article path lookup failed", error);
  }
  return NextResponse.next();
}

/**
 * Next.js keeps status 200 on a rewrite, so the page is fetched here and sent with the right status
 * (spec 03 §2.5). Only removed or unknown article URLs take this extra hop.
 */
async function pageWithStatus(request: NextRequest, path: string, status: 404 | 410): Promise<NextResponse> {
  const page = await fetch(new URL(path, request.url), { headers: { accept: "text/html" } });
  return new NextResponse(page.body, { status, headers: { "content-type": page.headers.get("content-type") ?? "text/html; charset=utf-8", "cache-control": "public, max-age=60" } });
}

export const config = {
  matcher: ["/((?!api|_next|favicon.ico|robots.txt|sitemap.xml|.*\\..*).*)"],
};
