import { createRevokePreviewLinkHandler } from "@/server/modules/articles";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const DELETE = createRevokePreviewLinkHandler(useCases.revokePreviewLink, actorResolver);
