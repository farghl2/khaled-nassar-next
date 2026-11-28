import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_LANGUAGE, isLanguage } from "@/shared/config/languages";

/**
 * Sends public pages without a language prefix to the Arabic version (R-LANG-02).
 * The API, the dashboard and static files are left alone.
 */
export function proxy(request: NextRequest) {
  const firstSegment = request.nextUrl.pathname.split("/")[1] ?? "";
  if (isLanguage(firstSegment)) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = `/${DEFAULT_LANGUAGE}${request.nextUrl.pathname === "/" ? "" : request.nextUrl.pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!api|dashboard|_next|favicon.ico|robots.txt|sitemap.xml|.*\\..*).*)"],
};
