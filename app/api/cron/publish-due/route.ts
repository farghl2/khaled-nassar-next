import { createCronHandler } from "@/server/platform/http/cron-handler";
import { cronSecret, publishDueJobs } from "@/server/composition/composition-root";

/** Called every minute by an external cron with CRON_SECRET (spec 03 §2.3): publishes scheduled articles on time. */
export const maxDuration = 60;

export const GET = createCronHandler(publishDueJobs, cronSecret);
