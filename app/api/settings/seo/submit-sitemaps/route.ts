import { createSubmitSitemapsHandler } from "@/server/modules/site-settings";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createSubmitSitemapsHandler(useCases.submitSitemaps, actorResolver);
