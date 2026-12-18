import { createExportCsvHandler } from "@/server/modules/analytics";
import { actorResolver, useCases } from "@/server/composition/composition-root";

/** Spec 11 §2.9: needs `export`. */
export const GET = createExportCsvHandler(useCases.exportReportCsv, actorResolver);
