import { CACHE_TAGS } from "@/server/platform/cache-revalidation/cache-tags";
import { InvalidInputError } from "@/server/platform/errors/application-errors";
import type { BriefRepository } from "../domain/brief-repository";
import { BriefNotFoundError } from "../domain/brief-errors";
import type { DailyBrief } from "../domain/daily-brief";
import type { BriefMedia, MediaCheck, PublicRefresh, ReaderNotifications, SearchEngines } from "./ports/brief-ports";

/** Shared steps of the brief use cases. */

export async function loadBrief(briefs: BriefRepository, id: string): Promise<DailyBrief> {
  const brief = await briefs.findById(id);
  if (!brief) throw new BriefNotFoundError();
  return brief;
}

const MEDIA_CODES: Record<Exclude<MediaCheck, { ok: true }>["reason"], string> = {
  not_found: "MEDIA_NOT_FOUND",
  not_ready: "MEDIA_NOT_READY",
  wrong_kind: "MEDIA_TYPE_NOT_ALLOWED",
};

/** Media errors pass through as 422 on the audio field (spec 06 §3.2). */
export async function assertAudioUsable(media: BriefMedia, mediaId: string): Promise<void> {
  const check = await media.checkAudio(mediaId);
  if (!check.ok) throw new InvalidInputError(MEDIA_CODES[check.reason], "Choose a ready audio file from the library", { audioMediaId: [check.reason] });
}

/** The brief's public address: `/{lang}/brief/{yyyy-mm-dd}`. */
export function briefUrl(siteUrl: string, brief: DailyBrief): string {
  return `${siteUrl.replace(/\/$/, "")}/${brief.props.language}/brief/${brief.props.briefDate.value}`;
}

/** Every cache tag a public change to a brief expires (spec 06 §7). */
export function briefRefreshTags(brief: DailyBrief): string[] {
  const { language, briefDate } = brief.props;
  return [CACHE_TAGS.brief(language, briefDate.value), CACHE_TAGS.briefs(language), `sitemap:${language}`];
}

/** After a change readers can see is committed: refresh the cached pages; on publish also tell search engines and readers. */
export class AfterBriefChange {
  constructor(
    private readonly pages: PublicRefresh,
    private readonly search: SearchEngines,
    private readonly readers: ReaderNotifications,
    private readonly siteUrl: string,
  ) {}

  async changed(brief: DailyBrief): Promise<void> {
    await this.pages.refresh(briefRefreshTags(brief));
  }

  async published(brief: DailyBrief): Promise<void> {
    await this.changed(brief);
    const base = this.siteUrl.replace(/\/$/, "");
    await this.search.submit([briefUrl(this.siteUrl, brief), `${base}/${brief.props.language}/brief`]);
    await this.readers.briefPublished({ id: brief.id, language: brief.props.language, briefDate: brief.props.briefDate.value });
  }
}
