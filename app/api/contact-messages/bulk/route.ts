import { createBulkContactMessagesHandler } from "@/server/modules/readers";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createBulkContactMessagesHandler(useCases.bulkUpdateContactMessages, actorResolver);
