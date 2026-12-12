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
        <ul className="grid gap-3 sm:grid-cols-2">
          {credits.map((credit) => (
            <li key={credit.id} className="flex gap-3 rounded-lg border border-border bg-card p-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- small thumbnails from the media CDN */}
              <img src={credit.url} alt={credit.alt ?? ""} width={64} height={64} loading="lazy" className="size-16 shrink-0 rounded object-cover" />
              <div className="flex min-w-0 flex-col gap-0.5 text-sm">
                <p className="font-semibold">{credit.credit ?? labels.noCredit}</p>
                {credit.license ? (
                  <p className="text-muted-foreground">
                    {labels.license}: {credit.license}
                  </p>
                ) : null}
                {credit.sourceUrl ? (
                  <a href={credit.sourceUrl} rel="noopener nofollow" className="truncate text-primary underline underline-offset-4">
                    {labels.source}
                  </a>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
