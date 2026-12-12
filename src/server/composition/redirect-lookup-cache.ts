/**
 * Old public URLs answer a real 301 from proxy.ts (T-SEO-01). With Cache Components the pages stream, so a
 * redirect decided inside a page would only be a <meta refresh> on a 200 (spec 04 §2.4, changed while building).
 * Lookups, misses included, are kept in memory for a minute to spare the database; a slug change shows up
 * within that minute.
 *
 * Any path under a language can be an old link: slug changes make /{language}/{kind}/{slug} ones, and
 * redirects added by hand on the SEO screen can start anywhere (spec 08 §3.5). The language homes can't.
 */
const CANDIDATE = /^\/(ar|en)\/[^?#]+$/;

export function isRedirectCandidate(pathname: string): boolean {
  return CANDIDATE.test(pathname) && pathname.length <= 500;
}

type Find = (input: { path: string }) => Promise<{ toPath: string } | null>;

export function createRedirectLookup(find: Find, options: { ttlMs: number; maxEntries: number; now?: () => number }) {
  const now = options.now ?? Date.now;
  const cache = new Map<string, { toPath: string | null; expiresAt: number }>();
  return async function lookup(pathname: string): Promise<string | null> {
    const path = pathname.replace(/\/$/, "");
    const hit = cache.get(path);
    if (hit && hit.expiresAt > now()) return hit.toPath;
    let toPath: string | null = null;
    try {
      toPath = (await find({ path }))?.toPath ?? null;
    } catch (error: unknown) {
      console.warn("Redirect lookup failed; serving the page", { path, error });
      return null;
    }
    cache.delete(path);
    if (cache.size >= options.maxEntries) cache.delete(cache.keys().next().value ?? "");
    cache.set(path, { toPath, expiresAt: now() + options.ttlMs });
    return toPath;
  };
}
