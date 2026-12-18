"use client";

import { useState } from "react";
import { useLivePolling } from "../hooks/use-live-polling";
import { fetchOlder, liveClock, type LiveFeedSnapshot } from "../lib/live-feed";
import { LiveFilter } from "./live-filter";
import { LiveUpdateItem, type LiveItemLabels } from "./live-update-item";

export type LiveFeedLabels = LiveItemLabels & {
  live: string;
  ended: string;
  what: string;
  lastUpdated: string;
  all: string;
  keyOnly: string;
  filter: string;
  newUpdates: string;
  offline: string;
  more: string;
  noKey: string;
};

/**
 * The live page below its links (R-LIVE-02): status, title, pinned summary and updates. Polls while live, visible
 * and online; new updates wait behind a sticky "{n} new updates" button; "See more" loads older ones.
 */
export function LiveUpdatesFeed({ slug, title, language, initial, labels }: { slug: string; title: string; language: "ar" | "en"; initial: LiveFeedSnapshot; labels: LiveFeedLabels }) {
  const feed = useLivePolling(slug, language, initial);
  const [hasOlder, setHasOlder] = useState(initial.hasOlder);
  const [loading, setLoading] = useState(false);
  const visible = feed.shown.filter((update) => !feed.keyOnly || update.isKey);
  const live = feed.status === "live";

  const more = async () => {
    const last = feed.shown.at(-1);
    if (!last) return;
    setLoading(true);
    const page = await fetchOlder(slug, language, last.id);
    setLoading(false);
    if (!page) return;
    feed.appendOlder(page.updates);
    setHasOlder(page.hasOlder);
  };

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-col gap-2">
        <span className={`inline-flex items-center gap-2 self-start text-sm font-bold ${live ? "text-destructive" : "text-muted-foreground"}`}>
          {live ? <span className="size-2.5 rounded-full bg-destructive motion-safe:animate-pulse" aria-hidden /> : null}
          {live ? labels.live : labels.ended}
        </span>
        <h1 className="text-[clamp(1.5rem,5vw,2.2rem)] font-bold leading-tight">{title}</h1>
      </header>
      <section aria-labelledby="live-what" className="flex flex-col gap-1.5 rounded-lg border-s-4 border-primary bg-muted/40 p-4">
        <h2 id="live-what" className="text-sm font-bold text-primary">
          {labels.what}
        </h2>
        <p className="whitespace-pre-line font-semibold">{feed.pinnedSummary}</p>
        <span className="text-xs text-muted-foreground">{labels.lastUpdated.replace("{time}", liveClock(feed.summaryUpdatedAt, language))}</span>
      </section>
      <LiveFilter keyOnly={feed.keyOnly} onChange={feed.setKeyOnly} labels={labels} />
      {feed.offline && live ? (
        <p role="status" className="rounded-md bg-warning-soft p-2.5 text-sm">
          {labels.offline}
        </p>
      ) : null}
      {feed.pending.length > 0 ? (
        <button type="button" onClick={feed.showPending} className="sticky top-16 z-10 min-h-11 self-center rounded-full bg-primary px-5 font-semibold text-primary-foreground shadow-md">
          {labels.newUpdates.replace("{n}", String(feed.pending.length))}
        </button>
      ) : null}
      <div>
        {visible.map((update) => (
          <LiveUpdateItem key={update.id} update={update} language={language} labels={labels} />
        ))}
        {visible.length === 0 && feed.keyOnly ? <p className="py-4 text-muted-foreground">{labels.noKey}</p> : null}
      </div>
      {hasOlder ? (
        <button type="button" disabled={loading} onClick={() => void more()} className="min-h-11 rounded-md border border-border px-4 font-semibold">
          {labels.more}
        </button>
      ) : null}
    </div>
  );
}
