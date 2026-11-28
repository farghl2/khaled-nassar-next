export type CheckStatus = "up" | "down";
export type HealthStatus = "ok" | "degraded";

interface HealthReportProps {
  checks: Record<string, CheckStatus>;
  version: string;
  checkedAt: Date;
}

/** The result of checking the platform's dependencies. Degraded if any dependency is down. */
export class HealthReport {
  private constructor(private readonly props: HealthReportProps) {}

  static create(props: HealthReportProps): HealthReport {
    return new HealthReport({ ...props, checks: { ...props.checks } });
  }

  get status(): HealthStatus {
    return Object.values(this.props.checks).every((check) => check === "up") ? "ok" : "degraded";
  }

  toJSON(): { status: HealthStatus; checks: Record<string, CheckStatus>; version: string; checkedAt: string } {
    return {
      status: this.status,
      checks: { ...this.props.checks },
      version: this.props.version,
      checkedAt: this.props.checkedAt.toISOString(),
    };
  }
}
