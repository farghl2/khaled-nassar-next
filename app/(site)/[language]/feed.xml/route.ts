import { createArticleFeedHandler } from "@/server/modules/articles";
import { siteUrl, useCases } from "@/server/composition/composition-root";
import { createI18n } from "@/shared/i18n/create-i18n";

export const GET = createArticleFeedHandler(useCases.listPublishedArticles, siteUrl, (language) => createI18n(language).t("site.name"));
