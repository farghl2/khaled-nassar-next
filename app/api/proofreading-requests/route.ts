import { createListProofreadingRequestsHandler } from "@/server/modules/works";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createListProofreadingRequestsHandler(useCases.listProofreadingRequests, actorResolver);
