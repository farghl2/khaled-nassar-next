import { handleRoute } from "@/server/platform/http/handle-route";
import { clientIpOf, hasStaffSessionCookie, readPublicJson } from "@/server/platform/http/public-request";
import { recordArticleViewRequestContract } from "@/shared/contracts/analytics.contract";
import type { RecordArticleView } from "../application/article-views.use-cases";

/** A view beacon is tiny; anything bigger isn't one. */
const VIEW_BODY_LIMIT_BYTES = 1024;
/** At most this many views a minute from one address per server instance; more are silently ignored. */
const VIEWS_PER_MINUTE = 120;
const MINUTE_MS = 60_000;
const MAX_TRACKED_ADDRESSES = 5_000;

/** In memory only: addresses are never stored, and the window resets every minute. */
export function createViewRateLimit(now: () => number = Date.now) {
  const windows = new Map<string, { start: number; count: number }>();
  return (ip: string | null): boolean => {
    if (!ip) return true;
    const time = now();
    const current = windows.get(ip);
    if (!current || time - current.start >= MINUTE_MS) {
      if (windows.size >= MAX_TRACKED_ADDRESSES) windows.clear();
      windows.set(ip, { start: time, count: 1 });
      return true;
    }
    current.count += 1;
    return current.count <= VIEWS_PER_MINUTE;
  };
}

/**
 * POST /api/public/views (T-DATA-01, spec 11 §5): the article page's beacon. 204 whether the view was
 * counted or not (bots, staff, unknown ids, too many), so the answer tells nothing. Never cached.
 */
export function createRecordArticleViewHandler(getUseCase: () => RecordArticleView, allow = createViewRateLimit()) {
  return async (request: Request): Promise<Response> =>
    handleRoute(async () => {
      const input = recordArticleViewRequestContract.parse(await readPublicJson(request, VIEW_BODY_LIMIT_BYTES));
      if (allow(clientIpOf(request))) {
        await getUseCase().execute({ ...input, userAgent: request.headers.get("user-agent"), hasStaffCookie: hasStaffSessionCookie(request.headers.get("cookie")) });
      }
      return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
    }, request);
}
