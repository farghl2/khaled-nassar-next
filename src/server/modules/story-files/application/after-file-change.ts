import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { StoryFileRepository } from "../domain/repositories";
import type { StoryFile } from "../domain/story-file";
import { type Language, LANGUAGES } from "../domain/text";
import type { PublicRefresh, SearchEngines } from "./ports/story-file-ports";

/** Every cache tag a public change to a file expires (spec 05 §7). */
export function fileRefreshTags(file: StoryFile, previousSlug?: string | null): string[] {
  const slugs = [file.props.slug, previousSlug].filter((slug): slug is string => Boolean(slug));
  return [
    CACHE_TAGS.storyFile(file.props.id),
    CACHE_TAGS.storyFileFeed(file.props.id),
    ...LANGUAGES.flatMap((language) => [
      CACHE_TAGS.storyFiles(language),
      `sitemap:${language}`,
      `home:${language}`,
      ...slugs.map((slug) => CACHE_TAGS.storyFileSlug(language, slug)),
    ]),
    ...(previousSlug ? [CACHE_TAGS.redirects] : []),
  ].filter((tag, index, all) => all.indexOf(tag) === index);
}

/**
 * After a change readers can see is committed: refresh the cached pages, and on make public, slug
 * change, close or reopen, tell search engines. A failed refresh is recorded on the file (F-S03).
 */
export class AfterFileChange {
  constructor(
    private readonly files: StoryFileRepository,
    private readonly pages: PublicRefresh,
    private readonly search: SearchEngines,
    private readonly audit: AuditLog,
    private readonly clock: ClockPort,
    private readonly siteUrl: string,
  ) {}

  async run(file: StoryFile, options: { previousSlug?: string | null; notifySearchIn?: readonly Language[] } = {}): Promise<void> {
    const { ok } = await this.pages.refresh(fileRefreshTags(file, options.previousSlug));
    if (!ok) {
      file.markRefreshFailed(this.clock.now());
      await this.files.save(file);
      await this.audit.record({ actorId: null, action: "public_refresh_failed", entityType: "story_file", entityId: file.props.id, details: {} });
    } else if (file.props.refreshFailedAt) {
      file.clearRefreshFailed();
      await this.files.save(file);
    }
    const languages = options.notifySearchIn ?? [];
    if (file.props.slug && languages.length > 0) {
      const base = this.siteUrl.replace(/\/$/, "");
      await this.search.submit(languages.flatMap((language) => [`${base}/${language}/files/${file.props.slug}`, `${base}/${language}/files`]));
    }
  }
}
