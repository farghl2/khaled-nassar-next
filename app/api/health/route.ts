import { createGetHealthHandler } from "@/server/modules/health";
import { useCases } from "@/server/composition/composition-root";

export const GET = createGetHealthHandler(useCases.checkHealth);
