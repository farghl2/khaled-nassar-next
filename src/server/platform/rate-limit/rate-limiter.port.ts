export type RateLimitRule = { limit: number; windowSeconds: number };
export type RateLimitResult = { allowed: boolean; retryAfterSeconds: number };

/** Counts attempts per key (e.g. "sign-in:ip:<hash>") in fixed time windows. */
export interface RateLimiter {
  hit(key: string, rule: RateLimitRule): Promise<RateLimitResult>;
  cleanOldRateLimits(before: Date): Promise<number>;
}
