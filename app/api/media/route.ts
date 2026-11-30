import { createListMediaHandler } from "@/server/modules/media";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createListMediaHandler(useCases.listMedia, actorResolver);
