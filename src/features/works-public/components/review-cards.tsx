import type { PublicReviewDto } from "@/shared/contracts/works.contract";
import { Shown } from "./work-card";

/**
 * Reviews (R-WORK-02): swipe on phones, two columns from tablets (the prototype's layout). The scrolling list
 * can take focus so keyboard users can scroll it too. A review about a shown book links to its card.
 */
export function ReviewCards({ reviews, language, labels }: { reviews: readonly PublicReviewDto[]; language: "ar" | "en"; labels: { list: string } }) {
  return (
    <ul
      aria-label={labels.list}
      tabIndex={0}
      className="grid snap-x snap-mandatory auto-cols-[85%] grid-flow-col gap-3 overflow-x-auto pb-1.5 focus-visible:outline-2 focus-visible:outline-primary md:grid-flow-row md:grid-cols-2 md:overflow-visible"
    >
      {reviews.map((review) => (
        <li key={review.id} className="snap-start">
          <figure className="m-0 grid h-full content-start gap-2.5 rounded-[14px] border border-border bg-card p-4">
            <blockquote className="m-0 text-[1.02rem] leading-[1.75]">
              <p>
                “<Shown text={review.quote} language={language} />”
              </p>
            </blockquote>
            <figcaption className="grid gap-0.5">
              <b>
                <Shown text={review.name} language={language} />
              </b>
              <span className="text-sm text-muted-foreground">
                {review.role ? <Shown text={review.role} language={language} /> : null}
                {review.role && review.work ? " · " : null}
                {review.work ? (
                  <a href={`/${language}/works#work-${review.work.id}`} className="underline underline-offset-4 hover:text-primary">
                    <Shown text={review.work.title} language={language} />
                  </a>
                ) : null}
              </span>
            </figcaption>
          </figure>
        </li>
      ))}
    </ul>
  );
}
