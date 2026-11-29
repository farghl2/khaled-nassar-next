import { createListMySessionsHandler } from "@/server/modules/access";
import { useCases } from "@/server/composition/composition-root";

export const GET = createListMySessionsHandler(useCases.listMySessions);
