import "server-only";
import { notFound, permanentRedirect } from "next/navigation";
import { loadRedirect, loadSectionBySlug, loadTagBySlug } from "@/server/composition/public-collections";
import { isLanguage, type Language } from "@/shared/config/languages";
import { isBuildPlaceholder } from "@/shared/routing/build-placeholder";

export type CollectionParams = Promise<{ language: string; slug: string }>;
export type CollectionSearch = Promise<Record<string, string | string[] | undefined>>;

/** No live slug: an old URL redirects permanently (spec 04 §2.4, Next.js answers 308), anything else is 404. */
async function redirectOrNotFound(path: string): Promise<never> {
  const redirect = await loadRedirect(path);
  if (redirect) permanentRedirect(redirect.toPath);
  notFound();
}

export async function resolveLanguage(raw: string): Promise<Language> {
  if (!isLanguage(raw)) notFound();
  return raw;
}

export async function resolveSection(params: CollectionParams) {
  const { language: raw, slug } = await params;
  const language = await resolveLanguage(raw);
  if (isBuildPlaceholder(slug)) notFound();
  const section = await loadSectionBySlug(slug);
  return section ? { language, section } : redirectOrNotFound(`/${language}/sections/${slug}`);
}

export async function resolveTag(params: CollectionParams) {
  const { language: raw, slug } = await params;
  const language = await resolveLanguage(raw);
  if (isBuildPlaceholder(slug)) notFound();
  const tag = await loadTagBySlug(slug);
  return tag ? { language, tag } : redirectOrNotFound(`/${language}/tags/${slug}`);
}
