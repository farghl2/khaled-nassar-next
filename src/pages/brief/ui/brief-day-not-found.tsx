import { language as rootLanguage } from "next/root-params";
import { BriefDayMissing } from "@/features/brief-reader";
import { loadBriefArchive } from "@/server/composition/public-brief";
import { isLanguage } from "@/shared/config/languages";

/**
 * Not found for /{language}/brief/{day} (F-R05 B2): status 404 with the latest briefs in the page. A
 * not-found page gets no params, so the language comes from the root segment. The build placeholder has
 * no language and reads nothing.
 */
export async function BriefDayNotFound() {
  const language = (await rootLanguage()) ?? "";
  if (!isLanguage(language)) return null;
  const archive = await loadBriefArchive(language, 1);
  return (
    <main className="site-read flex min-h-dvh flex-col gap-6 py-8">
      <BriefDayMissing language={language} entries={archive.items} />
    </main>
  );
}
