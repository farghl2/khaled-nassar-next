import Link from "next/link";
import { ChevronDown, Search } from "lucide-react";
import { MAX_COLLECTION_PAGE, type TypeGroup } from "@/shared/collection/collection-params";
import type { Language } from "@/shared/config/languages";
import { createI18n } from "@/shared/i18n/create-i18n";

interface LoadMoreLinkProps {
  language: Language;
  basePath: string;
  page: number;
  group: TypeGroup;
  shown: number;
  total: number;
}

/**
 * "Load more" is a real link to ?page=N+1 (R-HOME-03 pattern): works without JavaScript and keeps the place
 * on back. It jumps to the first new card. After the cap, it points to search instead.
 */
export function LoadMoreLink({ language, basePath, page, group, shown, total }: LoadMoreLinkProps) {
  const { t } = createI18n(language);
  if (shown >= total) return null;
  if (page >= MAX_COLLECTION_PAGE) {
    return (
      <Link href={`/${language}/search`} className="inline-flex min-h-11 items-center gap-2 self-center text-sm font-semibold text-primary">
        <Search className="size-4" aria-hidden />
        {t("collection.older")}
      </Link>
    );
  }
  const query = new URLSearchParams({ ...(group === "all" ? {} : { type: group }), page: String(page + 1) });
  return (
    <Link href={`${basePath}?${query.toString()}#item-${shown + 1}`} scroll={false} className="inline-flex min-h-11 items-center gap-2 self-center rounded-full border border-border px-6 font-semibold hover:border-primary">
      <ChevronDown className="size-4" aria-hidden />
      {t("collection.loadMore")}
    </Link>
  );
}
