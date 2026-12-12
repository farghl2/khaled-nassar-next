import { createCheckAiCrawlerAccessHandler, createGetAiCrawlerCheckHandler } from "@/server/modules/site-settings";
import { actorResolver, useCases } from "@/server/composition/composition-root";

export const GET = createGetAiCrawlerCheckHandler(useCases.getAiCrawlerCheck, actorResolver);
export const POST = createCheckAiCrawlerAccessHandler(useCases.checkAiCrawlerAccess, actorResolver);
