import { createFormTicketHandler } from "@/server/modules/readers";
import { useCases } from "@/server/composition/composition-root";

/** Spec 09 §2.6: a signed ticket for a public form; never cached. */
export const GET = createFormTicketHandler(useCases.publicFormGuard);
