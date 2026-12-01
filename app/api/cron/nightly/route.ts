import { createCronHandler } from "@/server/platform/http/cron-handler";
import { cronSecret, nightlyJobs } from "@/server/composition/composition-root";

/** Vercel Cron, once a night (vercel.json). Hobby functions stop at 60 seconds. */
export const maxDuration = 60;

export const GET = createCronHandler(nightlyJobs, cronSecret);
