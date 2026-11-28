import { z } from "zod";

/** GET /api/health response. Shared by the route handler, OpenAPI and the dashboard (ADR 002). */
export const healthReportContract = z
  .object({
    status: z.enum(["ok", "degraded"]),
    checks: z.object({ database: z.enum(["up", "down"]) }),
    version: z.string(),
    checkedAt: z.iso.datetime(),
  })
  .meta({ id: "HealthReport" });

export const healthResponseContract = z.object({ data: healthReportContract });

export type HealthReportDto = z.infer<typeof healthReportContract>;
