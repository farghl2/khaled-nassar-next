import { createPublicLiveHandler } from "@/server/modules/live";
import { useCases } from "@/server/composition/composition-root";

export const GET = createPublicLiveHandler(useCases.getPublicLiveCoverage);
