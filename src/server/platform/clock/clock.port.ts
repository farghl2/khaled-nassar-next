/** Current time, behind a port so use cases can be tested with a fixed time. */
export interface ClockPort {
  now(): Date;
}
