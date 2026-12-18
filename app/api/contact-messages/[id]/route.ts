import { createDeleteContactMessageHandler, createGetContactMessageHandler, createUpdateContactMessageHandler } from "@/server/modules/readers";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createGetContactMessageHandler(useCases.getContactMessage, actorResolver);
export const PATCH = createUpdateContactMessageHandler(useCases.updateContactMessage, actorResolver);
export const DELETE = createDeleteContactMessageHandler(useCases.deleteContactMessage, actorResolver);
