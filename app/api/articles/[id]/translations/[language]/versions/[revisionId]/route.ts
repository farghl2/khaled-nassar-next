import { createGetRevisionHandler } from "@/server/modules/articles";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createGetRevisionHandler(useCases.getRevision, actorResolver);
