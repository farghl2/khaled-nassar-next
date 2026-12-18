"use client";

import { useEffect } from "react";
import { sendReaderEvent } from "@/shared/lib/analytics";
import { articleContentId, countArticleView, reachedMarks, SCROLL_MARKS } from "@/shared/lib/reader-events";

/**
 * After the article has loaded: one platform view (T-DATA-01) and `scroll_depth` at 25, 50, 75 and 100% of
 * the body (T-GA-02), each mark once per page view. Listens to scrolling only until the last mark.
 */
export function ArticleReadTracker({ articleId, language, bodyId }: { articleId: string; language: "ar" | "en"; bodyId: string }) {
  useEffect(() => {
    countArticleView(articleId, language);
    const body = document.getElementById(bodyId);
    if (!body) return;
    const sent = new Set<number>();
    let frame = 0;
    const measure = () => {
      frame = 0;
      const box = body.getBoundingClientRect();
      const fraction = box.height > 0 ? (window.innerHeight - box.top) / box.height : 0;
      for (const percent of reachedMarks(fraction)) {
        if (sent.has(percent)) continue;
        sent.add(percent);
        sendReaderEvent({ name: "scroll_depth", params: { percent, content_id: articleContentId(articleId) } });
      }
      if (sent.size === SCROLL_MARKS.length) window.removeEventListener("scroll", onScroll);
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(measure);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    measure();
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [articleId, language, bodyId]);
  return null;
}
