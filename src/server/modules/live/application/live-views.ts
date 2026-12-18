import { InvalidInputError } from "@/server/platform/errors/application-errors";
import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import type { Language } from "../domain/home-pin";
import type { LiveCoverage, LiveStatus, LiveUpdate } from "../domain/live-coverage";
import type { LiveCoverageRepository } from "../domain/live-coverage-repository";
import { LiveNotFoundError, LiveSlugTakenError } from "../domain/live-errors";
import type { LiveImageSummary, LiveMedia } from "./ports/live-ports";

/** What the live use cases answer (spec 06 §5). Times are ISO strings. */

export type LiveImageView = { id: string; url: string; width: number; height: number; alt: string | null; credit: string | null; dominantColor: string | null };

export type LiveUpdateView = { id: string; clientId: string; text: string; image: LiveImageView | null; isKey: boolean; postedAt: string; editedAt: string | null };

export type LiveCoverageView = {
  id: string;
  slug: string;
  language: Language;
  title: string;
  pinnedSummary: string;
  summaryUpdatedAt: string;
  status: LiveStatus;
  articleId: string | null;
  startedAt: string;
  endedAt: string | null;
  updatedAt: string;
  /** The public page. */
  href: string;
};

export const livePath = (coverage: LiveCoverage) => `/${coverage.props.language}/live/${coverage.props.slug}`;

export function coverageView(coverage: LiveCoverage): LiveCoverageView {
  const p = coverage.props;
  return {
    id: p.id,
    slug: p.slug,
    language: p.language,
    title: p.title,
    pinnedSummary: p.pinnedSummary,
    summaryUpdatedAt: p.summaryUpdatedAt.toISOString(),
    status: p.status,
    articleId: p.articleId,
    startedAt: p.startedAt.toISOString(),
    endedAt: p.endedAt?.toISOString() ?? null,
    updatedAt: p.updatedAt.toISOString(),
    href: livePath(coverage),
  };
}

function imageView(image: LiveImageSummary | undefined, language: Language): LiveImageView | null {
  if (!image) return null;
  return { id: image.id, url: image.url, width: image.width, height: image.height, alt: (language === "ar" ? image.altAr : image.altEn) ?? image.altAr ?? image.altEn, credit: image.credit, dominantColor: image.dominantColor };
}

/** Updates with their images, in the coverage's language. */
export async function updateViews(media: LiveMedia, updates: readonly LiveUpdate[], language: Language): Promise<LiveUpdateView[]> {
  const ids = updates.map((update) => update.props.imageId).filter((id): id is string => Boolean(id));
  const images = ids.length ? await media.summaries(ids) : new Map<string, LiveImageSummary>();
  return updates.map(({ props: p }) => ({
    id: p.id,
    clientId: p.clientId,
    text: p.text,
    image: p.imageId ? imageView(images.get(p.imageId), language) : null,
    isKey: p.isKey,
    postedAt: p.postedAt.toISOString(),
    editedAt: p.editedAt?.toISOString() ?? null,
  }));
}

/** The tags a change to a coverage expires: its page, its slug lookup and the language's sitemap. */
export const liveTags = (coverage: LiveCoverage): string[] => [CACHE_TAGS.live(coverage.id), CACHE_TAGS.liveSlug(coverage.props.slug), CACHE_TAGS.lives(coverage.props.language)];

export async function loadCoverage(coverages: LiveCoverageRepository, id: string): Promise<LiveCoverage> {
  const coverage = await coverages.findById(id);
  if (!coverage) throw new LiveNotFoundError();
  return coverage;
}

/** Taken → `LIVE_SLUG_TAKEN` with the first free `slug-2`, `slug-3` … */
export async function assertSlugFree(coverages: LiveCoverageRepository, slug: string): Promise<void> {
  if (!(await coverages.slugExists(slug))) return;
  for (let n = 2; n < 100; n += 1) {
    const candidate = `${slug.slice(0, 76)}-${n}`;
    if (!(await coverages.slugExists(candidate))) throw new LiveSlugTakenError(candidate);
  }
  throw new LiveSlugTakenError(`${slug.slice(0, 70)}-${Date.now() % 100000}`);
}

const MEDIA_CODES = { not_found: "MEDIA_NOT_FOUND", not_ready: "MEDIA_NOT_READY", wrong_kind: "MEDIA_TYPE_NOT_ALLOWED" } as const;

/**
 * An update's photo must be an image; media errors pass through on `imageId` (spec 06 §3.2). A photo
 * still processing is accepted, as quick publish does: it was just uploaded from the phone and shows
 * on the page once ready.
 */
export async function assertImage(media: LiveMedia, imageId: string | null | undefined): Promise<void> {
  if (!imageId) return;
  const check = await media.checkImage(imageId);
  if (!check.ok && check.reason !== "not_ready") throw new InvalidInputError(MEDIA_CODES[check.reason], "Choose a ready image from the library", { imageId: [check.reason] });
}
