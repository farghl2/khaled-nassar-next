import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_LANGUAGE, isLanguage } from "@/shared/config/languages";

const SESSION_COOKIE = "kn_session";

/**
 * 1. Guards /dashboard/* (except /dashboard/sign-in*) when the session cookie is missing.
 *    The server layout performs the full session and permission verification.
 * 2. Sends public pages without a language prefix to the Arabic version (R-LANG-02).
 */
export function proxy(request: NextRequest) {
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

  const firstSegment = pathname.split("/")[1] ?? "";
  if (isLanguage(firstSegment)) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = `/${DEFAULT_LANGUAGE}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!api|_next|favicon.ico|robots.txt|sitemap.xml|.*\\..*).*)"],
};
