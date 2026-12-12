import { z } from "zod";
import { ServiceUnavailableError } from "@/server/platform/errors/application-errors";

/** Server-only settings, validated once on first use. Never import this from client code. */
const serverEnvSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  APP_VERSION: z.string().default("0.1.0"),
  /** 32 random bytes, base64. Encrypts 2FA secrets and keys backup-code hashes (ADR 007). */
  AUTH_ENCRYPTION_KEY: z.string().optional(),
  /** Cloudflare R2 / S3-compatible object storage (optional at startup; required when media storage is used). */
  R2_ENDPOINT: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_PUBLIC_BUCKET: z.string().optional(),
  R2_PRIVATE_BUCKET: z.string().optional(),
  NEXT_PUBLIC_MEDIA_URL: z.string().optional(),
  /** The public site's address, for links the server builds (preview links, share text). */
  NEXT_PUBLIC_SITE_URL: z.string().default("http://localhost:3000"),
  /**
   * Where background jobs run (ADR 008): "after-response" runs them in the same serverless function
   * right after the response (Vercel, no worker); "pg-boss" queues them for the worker (VPS).
   */
  JOB_RUNNER: z.enum(["after-response", "pg-boss"]).default("after-response"),
  /** IndexNow key (T-AI-05): submissions are skipped while it is unset. Served at /indexnow-key.txt. */
  INDEXNOW_KEY: z.string().regex(/^[A-Za-z0-9-]{8,128}$/).optional(),
  /** Set by Vercel: "production", "preview" or "development". Previews are never indexed (spec 08 §3.7). */
  VERCEL_ENV: z.enum(["production", "preview", "development"]).optional(),
  /** "off" hides this copy from search engines even in production, e.g. a staging server (spec 08 §3.7). */
  SITE_INDEXING: z.enum(["on", "off"]).default("on"),
  /**
   * Tests only: every Google API (token, GA4, Search Console) at this base URL, e.g. the E2E stand-in.
   * Never set in production: the service account would sign in somewhere else.
   */
  GOOGLE_API_BASE_URL: z.url().optional(),
  /** Bearer token Vercel Cron sends to /api/cron/nightly. */
  CRON_SECRET: z.string().optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export interface R2StorageConfig {
  endpoint: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicBucket: string;
  privateBucket: string;
  publicMediaUrl?: string;
}

let cached: ServerEnv | undefined;

export function serverEnv(): ServerEnv {
  cached ??= serverEnvSchema.parse({
    DATABASE_URL: process.env.DATABASE_URL,
    APP_VERSION: process.env.APP_VERSION ?? process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7),
    AUTH_ENCRYPTION_KEY: process.env.AUTH_ENCRYPTION_KEY,
    R2_ENDPOINT: process.env.R2_ENDPOINT,
    R2_ACCESS_KEY_ID: process.env.R2_ACCESS_KEY_ID,
    R2_SECRET_ACCESS_KEY: process.env.R2_SECRET_ACCESS_KEY,
    R2_PUBLIC_BUCKET: process.env.R2_PUBLIC_BUCKET,
    R2_PRIVATE_BUCKET: process.env.R2_PRIVATE_BUCKET,
    NEXT_PUBLIC_MEDIA_URL: process.env.NEXT_PUBLIC_MEDIA_URL,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || undefined,
    JOB_RUNNER: process.env.JOB_RUNNER || undefined,
    CRON_SECRET: process.env.CRON_SECRET,
    INDEXNOW_KEY: process.env.INDEXNOW_KEY || undefined,
    VERCEL_ENV: process.env.VERCEL_ENV || undefined,
    SITE_INDEXING: process.env.SITE_INDEXING || undefined,
    GOOGLE_API_BASE_URL: process.env.GOOGLE_API_BASE_URL || undefined,
  });
  return cached;
}

/** Validates that R2 object storage env vars are present; throws 503 ServiceUnavailableError otherwise. */
export function requireR2Config(env: ServerEnv = serverEnv()): R2StorageConfig {
  const { R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_PUBLIC_BUCKET, R2_PRIVATE_BUCKET, NEXT_PUBLIC_MEDIA_URL } = env;
  if (!R2_ENDPOINT || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_PUBLIC_BUCKET || !R2_PRIVATE_BUCKET) {
    throw new ServiceUnavailableError("SERVICE_UNAVAILABLE", "Media storage is not configured");
  }
  return {
    endpoint: R2_ENDPOINT,
    accessKeyId: R2_ACCESS_KEY_ID,
    secretAccessKey: R2_SECRET_ACCESS_KEY,
    publicBucket: R2_PUBLIC_BUCKET,
    privateBucket: R2_PRIVATE_BUCKET,
    publicMediaUrl: NEXT_PUBLIC_MEDIA_URL,
  };
}
