import { z } from "zod";

/** Server-only settings, validated once on first use. Never import this from client code. */
const serverEnvSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  APP_VERSION: z.string().default("0.1.0"),
  /** 32 random bytes, base64. Encrypts 2FA secrets and keys backup-code hashes (ADR 007). */
  AUTH_ENCRYPTION_KEY: z.string().optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cached: ServerEnv | undefined;

export function serverEnv(): ServerEnv {
  cached ??= serverEnvSchema.parse({
    DATABASE_URL: process.env.DATABASE_URL,
    APP_VERSION: process.env.APP_VERSION ?? process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7),
    AUTH_ENCRYPTION_KEY: process.env.AUTH_ENCRYPTION_KEY,
  });
  return cached;
}
