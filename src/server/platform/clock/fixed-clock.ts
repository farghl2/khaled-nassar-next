import type { ClockPort } from "./clock.port";

/** A clock that always returns the same time. For tests. */
export class FixedClock implements ClockPort {
  constructor(private readonly fixed: Date) {}

  now(): Date {
    return new Date(this.fixed);
  }
}
