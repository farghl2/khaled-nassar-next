import { createStoryFileFeedHandler } from "@/server/modules/story-files";
import { siteUrl, useCases } from "@/server/composition/composition-root";
import { loadStoryFileArticles } from "@/server/composition/public-story-files";
import { createI18n } from "@/shared/i18n/create-i18n";

export const GET = createStoryFileFeedHandler(
  useCases.getPublicStoryFile,
  async ({ language, storyFileId, pageSize }) => (await loadStoryFileArticles(language, storyFileId, pageSize)).items,
  siteUrl,
  (language) => createI18n(language).t("site.name"),
);
