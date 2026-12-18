import { createDeleteProofreadingRequestHandler, createGetProofreadingRequestHandler, createUpdateProofreadingRequestHandler } from "@/server/modules/works";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createGetProofreadingRequestHandler(useCases.getProofreadingRequest, actorResolver);
export const PATCH = createUpdateProofreadingRequestHandler(useCases.updateProofreadingRequest, actorResolver);
export const DELETE = createDeleteProofreadingRequestHandler(useCases.deleteProofreadingRequest, actorResolver);
