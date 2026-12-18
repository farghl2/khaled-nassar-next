import { createFindReaderDataHandler } from "@/server/modules/readers";
import { actorResolver, useCases } from "@/server/composition/composition-root";

/** T-LEGAL-02: owner only. */
export const GET = createFindReaderDataHandler(useCases.findReaderData, actorResolver);
