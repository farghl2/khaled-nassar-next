import type { WorkCardLabels } from "../components/work-card";
import type { WorkFiltersLabels } from "../components/work-filters";
import type { Language } from "@/shared/config/languages";
import { createI18n } from "@/shared/i18n/create-i18n";
import type { WorkKind } from "@/shared/vocabulary/works";

/** The works pieces' words in a language, shared by the works page and About. */
export function worksLabels(language: Language) {
  const { t } = createI18n(language);
  const kinds = t("works.kinds", { returnObjects: true }) as Record<WorkKind, string>;
  const card: WorkCardLabels = { kinds, pages: (count) => t("works.pages", { count }), viewBook: t("works.viewBook") };
  const filters: WorkFiltersLabels = {
    label: t("works.filters.label"),
    kind: t("works.filters.kind"),
    language: t("works.filters.language"),
    allKinds: t("works.filters.allKinds"),
    allLanguages: t("works.filters.allLanguages"),
    kinds,
    languages: { ar: t("works.filters.ar"), en: t("works.filters.en") },
  };
  return { card, filters, reviews: { list: t("works.reviews.list") }, request: { title: t("works.cta.title"), text: t("works.cta.text"), action: t("works.request") } };
}
