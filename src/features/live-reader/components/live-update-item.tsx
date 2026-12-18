import { liveClock, type LiveFeedUpdate } from "../lib/live-feed";

export type LiveItemLabels = { key: string; edited: string; photo: string };

/** One update as the prototype shows it: time (red when key) "· مهم", text, photo with reserved size and credit. */
export function LiveUpdateItem({ update, language, labels }: { update: LiveFeedUpdate; language: "ar" | "en"; labels: LiveItemLabels }) {
  const image = update.image;
  return (
    <article id={`update-${update.id}`} className="grid scroll-mt-20 gap-1.5 border-b border-border py-3.5">
      <p className="flex flex-wrap items-center gap-2 text-sm">
        <time dateTime={update.postedAt} className={`font-bold tabular-nums ${update.isKey ? "text-destructive" : "text-primary"}`}>
          {liveClock(update.postedAt, language)}
          {update.isKey ? ` · ${labels.key}` : ""}
        </time>
        {update.editedAt ? <span className="text-xs text-muted-foreground">{labels.edited}</span> : null}
      </p>
      <p className="whitespace-pre-line text-[1.05rem] leading-relaxed">{update.text}</p>
      {image ? (
        <figure className="grid gap-1">
          {/* eslint-disable-next-line @next/next/no-img-element -- media CDN URL; width and height reserve the space */}
          <img
            src={image.url}
            alt={image.alt ?? ""}
            width={image.width}
            height={image.height}
            loading="lazy"
            decoding="async"
            className="h-auto w-full rounded-md"
            style={image.dominantColor ? { backgroundColor: image.dominantColor } : undefined}
          />
          {image.credit ? (
            <figcaption className="text-xs text-muted-foreground">
              {labels.photo}: {image.credit}
            </figcaption>
          ) : null}
        </figure>
      ) : null}
    </article>
  );
}
