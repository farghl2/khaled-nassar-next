import { createPostLiveUpdateHandler } from "@/server/modules/live";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createPostLiveUpdateHandler(useCases.postLiveUpdate, actorResolver);
