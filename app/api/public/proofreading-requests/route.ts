import { createSubmitProofreadingRequestHandler } from "@/server/modules/works";
import { useCases } from "@/server/composition/composition-root";

/** The proofreading request form (R-WORK-03, F-R16). */
export const POST = createSubmitProofreadingRequestHandler(useCases.submitProofreadingRequest);
