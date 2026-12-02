import Link from "next/link";
import type { TypeGroup } from "@/shared/collection/collection-params";
import type { Language } from "@/shared/config/languages";
import { createI18n } from "@/shared/i18n/create-i18n";

interface TypeFilterChipsProps {
  language: Language;
  basePath: string;
  current: TypeGroup;
  /** Groups with at least one article here; others are hidden (spec 04 §2.9). */
  available: readonly TypeGroup[];
}

/** Type filter as links (?type=…), scrollable on a 390 px phone, 44 px targets. */
export function TypeFilterChips({ language, basePath, current, available }: TypeFilterChipsProps) {
  const { t } = createI18n(language);
  const groups: TypeGroup[] = ["all", ...available.filter((group) => group !== "all")];
  if (groups.length < 3) return null;
  return (
    <nav aria-label={t("collection.filterLabel")} className="-mx-4 overflow-x-auto px-4">
      <ul className="flex w-max gap-2">
        {groups.map((group) => (
          <li key={group}>
            <Link
              href={group === "all" ? basePath : `${basePath}?type=${group}`}
              aria-current={group === current ? "page" : undefined}
              className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-sm aria-[current=page]:border-primary aria-[current=page]:bg-primary-soft aria-[current=page]:font-semibold aria-[current=page]:text-primary"
            >
              {t(`collection.groups.${group}`)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
