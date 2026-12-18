import Link from "next/link";
import { WORK_KINDS, type WorkKind } from "@/shared/vocabulary/works";
import { worksHref, type WorksFilter } from "../lib/works-filter";

export type WorkFiltersLabels = { label: string; kind: string; language: string; allKinds: string; allLanguages: string; kinds: Record<WorkKind, string>; languages: Record<"ar" | "en", string> };

type Chip = { label: string; href: string; current: boolean; lang?: string };

/** One row of link chips: plain links, so filters work without JavaScript and each view has its own URL. */
function ChipRow({ label, chips }: { label: string; chips: Chip[] }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {chips.map((chip) => (
        <Link
          key={chip.href}
          href={chip.href}
          scroll={false}
          aria-current={chip.current ? "true" : undefined}
          lang={chip.lang}
          className="inline-flex min-h-11 items-center rounded-full border border-border px-3.5 text-sm font-semibold hover:border-primary aria-[current=true]:border-primary aria-[current=true]:bg-primary-soft aria-[current=true]:text-primary"
        >
          {chip.label}
        </Link>
      ))}
    </div>
  );
}

/** Kind and book-language filters of the works page (spec 10 §2.4): `?kind=&language=`. */
export function WorkFilters({ language, filter, labels }: { language: "ar" | "en"; filter: WorksFilter; labels: WorkFiltersLabels }) {
  const kinds: Chip[] = [
    { label: labels.allKinds, href: worksHref(language, { ...filter, kind: undefined }), current: !filter.kind },
    ...WORK_KINDS.map((kind) => ({ label: labels.kinds[kind], href: worksHref(language, { ...filter, kind }), current: filter.kind === kind })),
  ];
  const languages: Chip[] = [
    { label: labels.allLanguages, href: worksHref(language, { ...filter, bookLanguage: undefined }), current: !filter.bookLanguage },
    ...(["ar", "en"] as const).map((value) => ({ label: labels.languages[value], href: worksHref(language, { ...filter, bookLanguage: value }), current: filter.bookLanguage === value, lang: value })),
  ];
  return (
    <nav aria-label={labels.label} className="flex flex-col gap-2">
      <ChipRow label={labels.kind} chips={kinds} />
      <ChipRow label={labels.language} chips={languages} />
    </nav>
  );
}
