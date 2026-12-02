import Link from "next/link";
import type { Language } from "@/shared/config/languages";
import { createI18n } from "@/shared/i18n/create-i18n";

export type MenuSection = { id: string; slug: string; nameAr: string; nameEn: string; hasArticles: boolean };

/**
 * The "Sections" group of the header drawer (R-NAV-03, spec 04 §2.8): sections in menu order that have
 * articles in this language. The header itself and the menu settings are spec 08's.
 */
export function SectionsMenuList({ language, sections }: { language: Language; sections: MenuSection[] }) {
  const { t } = createI18n(language);
  const visible = sections.filter((section) => section.hasArticles);
  if (visible.length === 0) return null;
  return (
    <nav aria-label={t("collection.sectionsLabel")}>
      <p className="px-3 text-xs font-semibold text-muted-foreground">{t("collection.sectionsLabel")}</p>
      <ul className="flex flex-col">
        {visible.map((section) => (
          <li key={section.id}>
            <Link href={`/${language}/sections/${section.slug}`} className="flex min-h-11 items-center rounded-md px-3 hover:bg-muted">
              {language === "en" ? section.nameEn : section.nameAr}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
