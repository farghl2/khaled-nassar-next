import Link from "next/link";
import type { PublicStoryFileView } from "@/shared/contracts/public-story-files.contract";
import type { Language } from "@/shared/config/languages";
import { siteDate } from "../lib/dates";

/** "Where things stand" with its last-updated date (spec 05 §8). */
export function WhereThingsStand({ file, language, labels }: { file: PublicStoryFileView; language: Language; labels: { title: string; lastUpdated: string } }) {
  return (
    <section className="flex flex-col gap-2 rounded-lg border-s-4 border-primary bg-primary-soft/40 p-4" aria-labelledby="where-title">
      <h2 id="where-title" className="text-lg font-bold">{labels.title}</h2>
      <p className="text-lg font-semibold leading-relaxed">{file.where}</p>
      {file.whereUpdatedAt ? (
        <span className="text-sm text-muted-foreground">
          {labels.lastUpdated}: <time dateTime={file.whereUpdatedAt}>{siteDate(file.whereUpdatedAt, language)}</time>
        </span>
      ) : null}
    </section>
  );
}

/** Key questions as `<details>`, the first one open; works without JavaScript (spec 05 §8). */
export function KeyQuestions({ questions, language, labels }: { questions: PublicStoryFileView["questions"]; language: Language; labels: { title: string; source: string } }) {
  if (questions.length === 0) return null;
  return (
    <section className="flex flex-col gap-3" aria-labelledby="questions-title">
      <h2 id="questions-title" className="text-xl font-bold">{labels.title}</h2>
      {questions.map((question, index) => (
        <details key={question.id} open={index === 0} className="group rounded-lg border border-border bg-card">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-bold [&::-webkit-details-marker]:hidden">
            {question.question}
            <span className="text-xl text-primary group-open:hidden" aria-hidden>+</span>
            <span className="hidden text-xl text-primary group-open:inline" aria-hidden>−</span>
          </summary>
          <div className="flex flex-col gap-1.5 px-4 pb-4">
            <p className="leading-relaxed">{question.answer}</p>
            <span className="flex flex-wrap items-center gap-x-3 text-sm">
              <time dateTime={question.answerUpdatedAt} className="text-muted-foreground">{siteDate(question.answerUpdatedAt, language)}</time>
              {question.articleSlug ? (
                <Link href={`/${language}/articles/${question.articleSlug}`} className="inline-flex min-h-11 items-center font-semibold text-primary">{labels.source}</Link>
              ) : null}
            </span>
          </div>
        </details>
      ))}
    </section>
  );
}

/** The timeline, newest first; key events carry a label, not colour alone (spec 05 §8). */
export function StoryTimeline({ entries, language, labels }: { entries: PublicStoryFileView["timeline"]; language: Language; labels: { title: string; key: string; source: string } }) {
  if (entries.length === 0) return null;
  return (
    <section className="flex flex-col gap-3" aria-labelledby="timeline-title">
      <h2 id="timeline-title" className="text-xl font-bold">{labels.title}</h2>
      <ol className="ms-1.5 border-s-2 border-border">
        {entries.map((entry) => (
          <li key={entry.id} className="relative ps-5 pb-5 before:absolute before:-start-[7px] before:top-1.5 before:size-3 before:rounded-full before:border-[3px] before:border-primary before:bg-background data-[key=true]:before:border-accent-strong data-[key=true]:before:bg-accent-strong" data-key={entry.isKey}>
            <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <time dateTime={entry.day}>{siteDate(entry.day, language)}</time>
              {entry.isKey ? <span className="rounded-full bg-accent-soft px-2 py-0.5 font-semibold text-accent-strong">{labels.key}</span> : null}
            </span>
            {entry.articleSlug ? (
              <Link href={`/${language}/articles/${entry.articleSlug}`} className="inline-flex min-h-11 items-center font-semibold hover:text-primary">{entry.line}</Link>
            ) : (
              <p className="py-1">{entry.line}</p>
            )}
            {entry.sourceName || entry.sourceUrl ? (
              <p className="text-xs text-muted-foreground">
                {labels.source}:{" "}
                {entry.sourceUrl ? (
                  <a href={entry.sourceUrl} rel="noopener nofollow" target="_blank" className="inline-flex min-h-11 items-center underline">{entry.sourceName ?? new URL(entry.sourceUrl).hostname}</a>
                ) : (
                  entry.sourceName
                )}
              </p>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
