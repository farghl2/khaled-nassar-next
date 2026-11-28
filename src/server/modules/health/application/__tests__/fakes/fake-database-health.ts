import type { DatabaseHealthPort } from "../../ports/database-health.port";

/** Test double: answers whatever the test sets. */
export class FakeDatabaseHealth implements DatabaseHealthPort {
  constructor(private readonly behaviour: "reachable" | "unreachable" | "throws") {}

  async isReachable(): Promise<boolean> {
    if (this.behaviour === "throws") throw new Error("connection refused");
    return this.behaviour === "reachable";
  }
}
