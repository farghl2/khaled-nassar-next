"use client";

import { parseAsInteger, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";
import { COMPARE_MODES, REPORT_LANGUAGES, REPORT_RANGES } from "@/shared/vocabulary/analytics";
import type { ContentQueryDto, ReportQueryDto } from "@/shared/contracts/analytics.contract";

const CONTENT_SORTS = ["publishedAt", "views", "users", "engagementSeconds", "reached75", "shares", "platformViews"] as const;

/** The toolbar's period, comparison and language live in the URL (`?range=28d&compare=previous&language=all`). */
export function useReportQuery() {
  const [state, setState] = useQueryStates(
    {
      range: parseAsStringLiteral(REPORT_RANGES).withDefault("28d"),
      from: parseAsString,
      to: parseAsString,
      compare: parseAsStringLiteral(COMPARE_MODES).withDefault("previous"),
      language: parseAsStringLiteral(REPORT_LANGUAGES).withDefault("all"),
    },
    { history: "replace" },
  );
  const query: ReportQueryDto = {
    range: state.range,
    compare: state.compare,
    language: state.language,
    ...(state.range === "custom" && state.from && state.to ? { from: state.from, to: state.to } : {}),
  };
  // A custom range waits for both days before asking the server.
  const ready = state.range !== "custom" || Boolean(state.from && state.to);
  return { query, ready, state, setState };
}

/** The content table's filters, sort and page, also in the URL. */
export function useContentQuery() {
  const report = useReportQuery();
  const [state, setState] = useQueryStates(
    {
      section: parseAsString,
      type: parseAsString,
      storyFile: parseAsString,
      sort: parseAsStringLiteral(CONTENT_SORTS).withDefault("views"),
      direction: parseAsStringLiteral(["asc", "desc"] as const).withDefault("desc"),
      page: parseAsInteger.withDefault(1),
    },
    { history: "replace" },
  );
  const query: ContentQueryDto = {
    ...report.query,
    sort: state.sort,
    direction: state.direction,
    page: state.page,
    ...(state.section ? { section: state.section } : {}),
    ...(state.type ? { type: state.type } : {}),
    ...(state.storyFile ? { storyFile: state.storyFile } : {}),
  };
  return { ...report, query, content: state, setContent: setState };
}
