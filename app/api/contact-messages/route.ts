import { createListContactMessagesHandler } from "@/server/modules/readers";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createListContactMessagesHandler(useCases.listContactMessages, actorResolver);
