import { HealthReport, type CheckStatus } from "../domain/health-report";
import type { DatabaseHealthPort } from "./ports/database-health.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";

/** Checks the platform's dependencies. A failing check is reported as "down", never thrown. */
export class CheckHealth {
  constructor(
    private readonly databaseHealth: DatabaseHealthPort,
    private readonly clock: ClockPort,
    private readonly version: string,
  ) {}

  async execute(): Promise<HealthReport> {
    const database = await this.checkDatabase();
    return HealthReport.create({ checks: { database }, version: this.version, checkedAt: this.clock.now() });
  }

  private async checkDatabase(): Promise<CheckStatus> {
    try {
      return (await this.databaseHealth.isReachable()) ? "up" : "down";
    } catch {
      return "down";
    }
  }
}
