import { Suspense, type ReactNode } from "react";

type Search = Record<string, string | string[] | undefined>;

interface QueryViewProps<Query> {
  searchParams: Promise<Search>;
  /** Reads the query; called with `{}` for the first view. */
  parse: (search: Search) => Query;
  children: (query: Query) => ReactNode;
  /**
   * Shown instead of the first view. For pages with no `[slug]` (/files, /opinion): Next.js prerenders
   * those at build time, and the first view would need the production database during the build.
   */
  fallback?: ReactNode;
}

/**
 * The first view of a list (no `?page=` or filter) goes into the page's cached HTML, so readers without
 * JavaScript and crawlers get it as plain HTML. The view for the URL's own query streams in its place.
 * "Load more" and filters need JavaScript (decision 2026-12-04): reading the query is request-time
 * data, which Next.js can't put in cached HTML.
 */
export function QueryView<Query>({ searchParams, parse, children, fallback }: QueryViewProps<Query>) {
  return (
    <Suspense fallback={fallback ?? children(parse({}))}>
      <ParsedQuery searchParams={searchParams} parse={parse} render={children} />
    </Suspense>
  );
}

async function ParsedQuery<Query>({ searchParams, parse, render }: { searchParams: Promise<Search>; parse: (search: Search) => Query; render: (query: Query) => ReactNode }) {
  return <>{render(parse(await searchParams))}</>;
}
