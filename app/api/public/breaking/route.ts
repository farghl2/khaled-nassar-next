import { createPublicBreakingHandler } from "@/server/modules/live";
import { useCases } from "@/server/composition/composition-root";

export const GET = createPublicBreakingHandler(useCases.getPublicBreaking);
