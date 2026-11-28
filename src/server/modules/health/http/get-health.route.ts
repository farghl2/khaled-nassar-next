import { handleRoute } from "@/server/platform/http/handle-route";
import { jsonOk } from "@/server/platform/http/api-responses";
import { healthReportContract } from "@/shared/contracts/health.contract";
import type { CheckHealth } from "../application/check-health.use-case";

/** GET /api/health: 200 when everything is up, 503 when degraded. Public, never cached. */
export function createGetHealthHandler(getCheckHealth: () => CheckHealth) {
  return async function GET(): Promise<Response> {
    return handleRoute(async () => {
      const report = healthReportContract.parse((await getCheckHealth().execute()).toJSON());
      return jsonOk(report, {
        status: report.status === "ok" ? 200 : 503,
        headers: { "Cache-Control": "no-store" },
      });
    });
  };
}
