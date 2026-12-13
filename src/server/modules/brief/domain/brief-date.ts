import { InvalidInputError } from "@/server/platform/errors/application-errors";

/** Kuwait is UTC+3 all year (no daylight saving), so Kuwait days and times are plain offsets. */
const KUWAIT_OFFSET_MS = 3 * 60 * 60 * 1000;
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
/** The first day a brief can have (spec 06 §3.1). */
const FIRST_DAY = "2026-01-01";
/** A brief can be prepared up to this many days ahead. */
const MAX_DAYS_AHEAD = 30;

/** The Kuwait calendar day of an instant, as YYYY-MM-DD. */
export function kuwaitDay(instant: Date): string {
  return new Date(instant.getTime() + KUWAIT_OFFSET_MS).toISOString().slice(0, 10);
}

/** The Kuwait hour (0–23) of an instant. */
export function kuwaitHour(instant: Date): number {
  return new Date(instant.getTime() + KUWAIT_OFFSET_MS).getUTCHours();
}

/** The instant of a Kuwait clock time ("HH:mm") on a Kuwait day. */
export function kuwaitTimeOn(day: string, time: string): Date {
  return new Date(new Date(`${day}T${time}:00Z`).getTime() - KUWAIT_OFFSET_MS);
}

function isRealDay(value: string): boolean {
  if (!DAY_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** A brief's calendar day in Kuwait time, YYYY-MM-DD (spec 06 §3.1). */
export class BriefDate {
  private constructor(readonly value: string) {}

  /** A day read back from storage; trusted. */
  static of(value: string): BriefDate {
    return new BriefDate(value);
  }

  static today(now: Date): BriefDate {
    return new BriefDate(kuwaitDay(now));
  }

  /** A day someone typed: a real day from 2026-01-01 to today + 30 days, else a `briefDate` field error. */
  static parse(value: string, now: Date): BriefDate {
    const latest = BriefDate.today(now).addDays(MAX_DAYS_AHEAD).value;
    if (!isRealDay(value) || value < FIRST_DAY || value > latest) {
      throw new InvalidInputError("VALIDATION_FAILED", `Choose a day from ${FIRST_DAY} to ${latest}`, { briefDate: ["invalid"] });
    }
    return new BriefDate(value);
  }

  addDays(days: number): BriefDate {
    const date = new Date(`${this.value}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return new BriefDate(date.toISOString().slice(0, 10));
  }

  toString(): string {
    return this.value;
  }
}
