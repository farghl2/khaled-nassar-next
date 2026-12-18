import { PAGE_ANALYTICS_ATTRIBUTE, type PageAnalytics as Params } from "./analytics";

/**
 * The frame's analytics slot (T-GA-01): a content page renders this with its parameters (content id, type,
 * section…) and the GA tag sends them with that page's view. Server markup only (no client code), so it
 * doesn't add to the public script budget.
 */
export function PageAnalytics({ params }: { params: Params }) {
  return <span hidden {...{ [PAGE_ANALYTICS_ATTRIBUTE]: JSON.stringify(params) }} />;
}
