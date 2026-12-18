import { createSendContactMessageHandler } from "@/server/modules/readers";
import { useCases } from "@/server/composition/composition-root";

/** The contact form (R-PAGE-04, F-R09). */
export const POST = createSendContactMessageHandler(useCases.sendContactMessage);
