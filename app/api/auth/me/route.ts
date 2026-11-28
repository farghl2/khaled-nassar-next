import { createGetMeHandler } from "@/server/modules/access";
import { actorResolver } from "@/server/composition/composition-root";

export const GET = createGetMeHandler(actorResolver);
