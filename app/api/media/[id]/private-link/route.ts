import { createPrivateLinkHandler } from "@/server/modules/media";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createPrivateLinkHandler(useCases.createPrivateLink, actorResolver);
