import type { ImageCreditDto } from "../types";

type Labels = { title: string; empty: string; source: string; license: string; noCredit: string };

/** The generated list on the photo credits page (spec 08 §2.17): every public image in use with its credit. */
export function CreditsList({ credits, labels }: { credits: readonly ImageCreditDto[]; labels: Labels }) {
  return (
    <section aria-labelledby="credits-title" className="flex flex-col gap-3">
      <h2 id="credits-title" className="font-display text-xl font-bold">
        {labels.title}
      </h2>
      {credits.length === 0 ? (
        <p className="text-muted-foreground">{labels.empty}</p>
      ) : (
        // The prototype's list: a 96 px square, then what the photo shows, who took it, and its licence and source.
        <ul className="divide-y divide-border">
          {credits.map((credit) => (
            <li key={credit.id} className="grid grid-cols-[96px_1fr] items-center gap-3 py-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- small thumbnails from the media CDN */}
              <img src={credit.url} alt={credit.alt ?? ""} width={96} height={96} loading="lazy" className="aspect-square w-24 rounded-lg bg-muted object-cover" />
              <div className="flex min-w-0 flex-col gap-0.5">
                {credit.alt ? <p className="font-semibold">{credit.alt}</p> : null}
                <p className="text-[0.85rem]">
                  <bdi>{credit.credit ?? labels.noCredit}</bdi>
                </p>
                {credit.license || credit.sourceUrl ? (
                  <p className="flex flex-wrap items-center gap-x-1.5 text-[0.85rem] text-muted-foreground">
                    {credit.license ? (
                      <span>
                        {labels.license}: {credit.license}
                      </span>
                    ) : null}
                    {credit.license && credit.sourceUrl ? <span aria-hidden>·</span> : null}
                    {credit.sourceUrl ? (
                      <a href={credit.sourceUrl} rel="noopener nofollow" target="_blank" className="inline-flex min-h-11 items-center font-semibold text-primary">
                        {labels.source} ↗
                      </a>
                    ) : null}
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
