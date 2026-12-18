import { createPublicLiveUpdatesHandler } from "@/server/modules/live";
import { useCases } from "@/server/composition/composition-root";

export const GET = createPublicLiveUpdatesHandler(useCases.getPublicLiveCoverage);
