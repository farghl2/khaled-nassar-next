import { RedirectPathInvalidError } from "./redirect-errors";

const SITE_PATH = /^\/(ar|en)(\/[^\s?#]*)?$/;
const BASE = "https://site.invalid";
const MAX_PATH = 500;

/**
 * An old link as stored (spec 08 §3.5): a site path under /ar/ or /en/, query and fragment dropped,
 * no trailing slash, percent-encoded the way browsers send it (so proxy.ts finds it).
 */
export function normaliseFromPath(input: string): string {
  const text = input.trim();
  if (!text.startsWith("/") || text.startsWith("//")) throw new RedirectPathInvalidError("fromPath");
  const path = new URL(text, BASE).pathname.replace(/\/+$/, "");
  if (path.length > MAX_PATH || !SITE_PATH.test(path) || path === "/ar" || path === "/en") throw new RedirectPathInvalidError("fromPath");
  return path;
}

/** Where it goes: a site path under /ar/ or /en/ (its query kept), or a full https:// link. */
export function normaliseToPath(input: string): string {
  const text = input.trim();
  if (text.length === 0 || text.length > MAX_PATH) throw new RedirectPathInvalidError("toPath");
  if (/^https:\/\//i.test(text)) {
    try {
      return new URL(text).toString();
    } catch {
      throw new RedirectPathInvalidError("toPath");
    }
  }
  if (!text.startsWith("/") || text.startsWith("//")) throw new RedirectPathInvalidError("toPath");
  const url = new URL(text, BASE);
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, "") : url.pathname;
  if (!SITE_PATH.test(path)) throw new RedirectPathInvalidError("toPath");
  return `${path}${url.search}`;
}

/** The path part of a site target, for following chains (`/ar/x?y` → `/ar/x`); null for outside links. */
export function sitePathOf(toPath: string): string | null {
  return toPath.startsWith("/") ? toPath.split("?")[0]! : null;
}
