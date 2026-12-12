"use client";

import { useLayoutEffect } from "react";
import { setPageAnalytics, type PageAnalytics as Params } from "@/shared/lib/analytics";

/**
 * The frame's analytics slot (T-GA-01): a content page renders this with its parameters (content id, type,
 * section…) and they go with that page's view. Renders nothing.
 */
export function PageAnalytics({ params }: { params: Params }) {
  const key = JSON.stringify(params);
  useLayoutEffect(() => {
    setPageAnalytics(JSON.parse(key) as Params);
  }, [key]);
  return null;
}
