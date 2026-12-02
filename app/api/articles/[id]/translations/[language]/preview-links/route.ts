import { createPreviewLinkHandlers } from "@/server/modules/articles";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const { POST, GET } = createPreviewLinkHandlers(useCases.createPreviewLink, useCases.listPreviewLinks, actorResolver);
