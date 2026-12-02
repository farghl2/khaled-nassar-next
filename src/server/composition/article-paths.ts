import "server-only";
import { useCases } from "./composition-root";

type ArticlePathResult = Awaited<ReturnType<ReturnType<typeof useCases.resolveArticlePath>["execute"]>>;

const TTL_MS = 60_000;
const MAX_ENTRIES = 2_000;
const memory = new Map<string, { result: ArticlePathResult; until: number }>();

/**
 * What an article URL is, for proxy.ts (spec 03 §2.5): kept in this server instance's memory for 60
 * seconds, so most visits cost no database query. A change shows within a minute; the page content
 * itself changes at once because its cache tags are expired.
 */
export async function resolveArticlePath(language: "ar" | "en", slug: string, now = Date.now()): Promise<ArticlePathResult> {
  const key = `${language}:${slug}`;
  const cached = memory.get(key);
  if (cached && cached.until > now) return cached.result;
  const result = await useCases.resolveArticlePath().execute({ language, slug });
  if (memory.size >= MAX_ENTRIES) memory.delete(memory.keys().next().value as string);
  memory.set(key, { result, until: now + TTL_MS });
  return result;
}
