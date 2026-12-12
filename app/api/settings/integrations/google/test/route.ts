import { createTestGoogleConnectionHandler } from "@/server/modules/site-settings";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createTestGoogleConnectionHandler(useCases.testGoogleConnection, actorResolver);
