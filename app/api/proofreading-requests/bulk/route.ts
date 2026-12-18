import { createBulkProofreadingRequestsHandler } from "@/server/modules/works";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const POST = createBulkProofreadingRequestsHandler(useCases.bulkUpdateProofreadingRequests, actorResolver);
