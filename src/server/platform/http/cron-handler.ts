import { timingSafeEqual } from "node:crypto";
import { jsonError } from "./api-responses";

export type CronJobs = Readonly<Record<string, () => Promise<unknown>>>;

/**
 * A route Vercel Cron calls (ADR 008 amendment): checks the CRON_SECRET bearer token, runs each job
 * in order, and reports every result. One failing job doesn't stop the others; any failure answers 500
 * so it shows in Vercel's logs.
 */
export function createCronHandler(jobs: CronJobs, getSecret: () => string | undefined) {
  return async function GET(request: Request): Promise<Response> {
    // Read the request first: that is what tells Next.js this route is dynamic. Reading settings first
    // made the build prerender it (failing without DATABASE_URL, or freezing a 401 into the build).
    const authorization = request.headers.get("authorization") ?? "";
    const secret = getSecret();
    if (!secret) return jsonError(503, "CRON_NOT_CONFIGURED", "CRON_SECRET is not set");
    if (!sameSecret(authorization, `Bearer ${secret}`)) {
      return jsonError(401, "UNAUTHENTICATED", "Wrong cron secret");
    }

    const report: Record<string, { ok: boolean; result?: unknown; error?: string }> = {};
    for (const [name, run] of Object.entries(jobs)) {
      try {
        const result = await run();
        report[name] = result === undefined ? { ok: true } : { ok: true, result };
      } catch (error) {
        console.error(`[cron] ${name} failed`, error);
        report[name] = { ok: false, error: error instanceof Error ? error.message : "failed" };
      }
    }
    const allOk = Object.values(report).every((entry) => entry.ok);
    return Response.json({ data: report }, { status: allOk ? 200 : 500, headers: { "Cache-Control": "no-store" } });
  };
}

function sameSecret(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
