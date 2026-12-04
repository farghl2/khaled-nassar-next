import { createArchiveHandler } from "@/server/modules/articles";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createArchiveHandler(useCases.archiveArticle, actorResolver, false);
