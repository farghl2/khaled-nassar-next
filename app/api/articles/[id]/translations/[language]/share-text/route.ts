import { createShareTextHandler } from "@/server/modules/articles";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createShareTextHandler(useCases.getShareText, actorResolver);
