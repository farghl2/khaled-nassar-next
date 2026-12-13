import { z } from "zod";

/** Route params as Next.js passes them: a brief id is a uuid. */
export type BriefContext = { params: Promise<{ id: string }> };

const briefParams = z.object({ id: z.uuid() });

export const parseBriefParams = async (context: BriefContext) => briefParams.parse(await context.params);
