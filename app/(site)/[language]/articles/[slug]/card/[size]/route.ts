import { createShareCardHandler } from "@/server/modules/articles";
import { useCases } from "@/server/composition/composition-root";

export const GET = createShareCardHandler(useCases.renderShareCard);
