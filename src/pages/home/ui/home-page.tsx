import { Newspaper } from "lucide-react";
import { createI18n } from "@/shared/i18n/create-i18n";
import { isLanguage, DEFAULT_LANGUAGE, type Language } from "@/shared/config/languages";

/** Public home page. For now a placeholder that proves the bilingual, server-rendered setup. */
export async function HomePage({ params }: { params: Promise<{ language: string }> }) {
  const { language: raw } = await params;
  const language: Language = isLanguage(raw) ? raw : DEFAULT_LANGUAGE;
  const { t } = createI18n(language);

  return (
    <main className="mx-auto flex max-w-2xl flex-col justify-center gap-6 px-4 py-12">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
        <Newspaper className="size-7" aria-hidden />
      </span>
      <h1 className="font-display text-4xl font-bold">{t("site.name")}</h1>
      <p className="text-lg text-muted-foreground">{t("home.intro")}</p>
      <p className="w-fit rounded-full bg-accent-soft px-4 py-1 font-semibold text-accent-strong">{t("home.comingSoon")}</p>
    </main>
  );
}
