import { createDeleteBriefHandler, createGetBriefHandler, createSaveBriefHandler } from "@/server/modules/brief";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createGetBriefHandler(useCases.getBrief, actorResolver);
export const PATCH = createSaveBriefHandler(useCases.saveBrief, actorResolver);
export const DELETE = createDeleteBriefHandler(useCases.deleteBrief, actorResolver);
