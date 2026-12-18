"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { keyOnlyFrom, mergeSnapshot, pollLive, POLL_MS, type LiveFeedSnapshot, type LiveFeedUpdate } from "../lib/live-feed";

const KEY_EVENT = "kn:live-key";

function subscribe(events: readonly string[], target: () => EventTarget) {
  return (onChange: () => void) => {
    for (const event of events) target().addEventListener(event, onChange);
    return () => {
      for (const event of events) target().removeEventListener(event, onChange);
    };
  };
}

const onlineStore = subscribe(["online", "offline"], () => window);
const visibleStore = subscribe(["visibilitychange"], () => document);
const keyStore = subscribe(["popstate", KEY_EVENT], () => window);

/**
 * The live page's state (spec 06 §2.8): polls every 20 seconds with `If-None-Match` while the coverage is live,
 * the tab visible and the phone online; stops for good once the coverage ends.
 */
export function useLivePolling(slug: string, language: "ar" | "en", initial: LiveFeedSnapshot) {
  const [feed, setFeed] = useState<{ shown: LiveFeedUpdate[]; pending: LiveFeedUpdate[] }>({ shown: initial.updates, pending: [] });
  const [coverage, setCoverage] = useState({ status: initial.status, pinnedSummary: initial.pinnedSummary, summaryUpdatedAt: initial.summaryUpdatedAt });
  const online = useSyncExternalStore(onlineStore, () => navigator.onLine, () => true);
  const visible = useSyncExternalStore(visibleStore, () => document.visibilityState === "visible", () => true);
  const keyOnly = useSyncExternalStore(keyStore, () => keyOnlyFrom(window.location.search), () => false);
  const etag = useRef<string | null>(`"${initial.version}"`);
  const resumed = useRef(false);

  const poll = useCallback(async () => {
    const result = await pollLive(slug, language, etag.current);
    if (result.kind !== "changed") return;
    etag.current = result.etag;
    const { snapshot } = result;
    setFeed((current) => mergeSnapshot(current.shown, current.pending, snapshot.updates, snapshot.hasOlder));
    setCoverage({ status: snapshot.status, pinnedSummary: snapshot.pinnedSummary, summaryUpdatedAt: snapshot.summaryUpdatedAt });
  }, [slug, language]);

  const live = coverage.status === "live";
  useEffect(() => {
    if (!live || !online || !visible) return;
    // Coming back to the tab or the signal: ask at once; the first render already has the latest.
    if (resumed.current) void poll();
    resumed.current = true;
    const timer = window.setInterval(() => void poll(), POLL_MS);
    return () => window.clearInterval(timer);
  }, [live, online, visible, poll]);

  const setKeyOnly = (value: boolean) => {
    const url = new URL(window.location.href);
    if (value) url.searchParams.set("key", "1");
    else url.searchParams.delete("key");
    window.history.replaceState(window.history.state, "", url);
    window.dispatchEvent(new Event(KEY_EVENT));
  };

  /** Inserts the waiting updates on top and keeps the reader's place (the page grows above them). */
  const showPending = () => {
    const before = document.documentElement.scrollHeight;
    const top = window.scrollY;
    setFeed((current) => ({ shown: [...current.pending, ...current.shown], pending: [] }));
    requestAnimationFrame(() => window.scrollTo({ top: top + document.documentElement.scrollHeight - before }));
  };

  const appendOlder = (older: readonly LiveFeedUpdate[]) =>
    setFeed((current) => ({ ...current, shown: [...current.shown, ...older.filter((update) => !current.shown.some((known) => known.id === update.id))] }));

  return { ...feed, ...coverage, offline: !online, keyOnly, setKeyOnly, showPending, appendOlder };
}
