import type { EnqueueOptions } from "@/server/platform/job-queue/job-queue.port";

/**
 * The media processing job, defined once. The upload use case, the pg-boss queue and the worker all
 * read it, so whichever creates the queue first gives it the same retry settings.
 */
export const PROCESS_MEDIA_JOB = "process-media";

export const PROCESS_MEDIA_JOB_OPTIONS = { retryLimit: 3, retryDelay: 30, retryBackoff: true } as const satisfies EnqueueOptions;
