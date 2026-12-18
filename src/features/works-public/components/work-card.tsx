import type { PublicWorkDto, ShownTextDto } from "@/shared/contracts/works.contract";
import type { WorkKind } from "@/shared/vocabulary/works";
import { BookCover } from "./book-cover";

export type WorkCardLabels = { kinds: Record<WorkKind, string>; pages: (count: number) => string; viewBook: string };

/** Text in the page language, or in the book's language with `lang` when that is all there is (spec 10 §2.3). */
export function Shown({ text, language }: { text: ShownTextDto; language: "ar" | "en" }) {
  return text.language === language ? <>{text.text}</> : <span lang={text.language}>{text.text}</span>;
}

/** One book (R-WORK-01): cover, kinds, title, author, publisher · year · pages, note and the book's link. */
export function WorkCard({ work, language, labels, headingLevel = 3 }: { work: PublicWorkDto; language: "ar" | "en"; labels: WorkCardLabels; headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const details = [work.publisher ? <Shown key="publisher" text={work.publisher} language={language} /> : null, <span key="year">{work.year}</span>, work.pages ? <span key="pages">{labels.pages(work.pages)}</span> : null].filter(Boolean);
  return (
    <article id={`work-${work.id}`} className="grid min-w-0 scroll-mt-24 content-start gap-2.5">
      <BookCover work={work} />
      <div className="flex flex-col gap-1">
        <ul className="flex flex-wrap gap-1">
          {work.kinds.map((kind) => (
            <li key={kind} className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary">
              {labels.kinds[kind]}
            </li>
          ))}
        </ul>
        <Heading className="text-[0.98rem] font-bold leading-snug">
          <Shown text={work.title} language={language} />
        </Heading>
        <span className="text-sm">
          <Shown text={work.author} language={language} />
        </span>
        <span className="text-sm text-muted-foreground">
          {details.map((detail, index) => (
            <span key={index}>
              {index > 0 ? " · " : null}
              {detail}
            </span>
          ))}
        </span>
        {work.note ? (
          <p className="mt-1 text-sm">
            <Shown text={work.note} language={language} />
          </p>
        ) : null}
        {work.link ? (
          <a href={work.link} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline-offset-4 hover:underline">
            {labels.viewBook}
          </a>
        ) : null}
      </div>
    </article>
  );
}

/** The cards in the prototype's grid: two columns on phones, more as the page widens. */
export function WorksGrid({ works, language, labels }: { works: readonly PublicWorkDto[]; language: "ar" | "en"; labels: WorkCardLabels }) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-[18px]">
      {works.map((work) => (
        <li key={work.id} className="min-w-0">
          <WorkCard work={work} language={language} labels={labels} />
        </li>
      ))}
    </ul>
  );
}
