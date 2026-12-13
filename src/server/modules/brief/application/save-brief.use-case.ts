import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import { BriefArticleNotPublishedError, BriefAudioTooLargeError, BriefChangedError } from "../domain/brief-errors";
import type { BriefRepository } from "../domain/brief-repository";
import type { BriefItemText, DailyBrief } from "../domain/daily-brief";
import { type AfterBriefChange, assertAudioUsable, loadBrief } from "./brief-support";
import type { BriefView, BriefViews } from "./brief-views";
import { MANAGE_BRIEF } from "./permissions";
import type { BriefMedia, PublishedArticles } from "./ports/brief-ports";

/** Brief audio is at most 20 MB (spec 06 §2.9); the media module's own audio limit stays 200 MB. */
export const MAX_BRIEF_AUDIO_BYTES = 20 * 1024 * 1024;

export type SaveBriefInput = {
  /** The `version` the dashboard loaded. */
  version: string;
  /** The whole item list in display order; left out = unchanged. */
  items?: BriefItemText[];
  /** `null` removes the audio; left out = unchanged. */
  audioMediaId?: string | null;
};

/**
 * Saves the brief's items and audio (A-BRIEF-01, spec 06 §4.1 SaveBrief). A scheduled or published brief
 * keeps 3 to 5 items; a public brief's pages are refreshed after the save.
 */
export class SaveBrief {
  constructor(
    private readonly briefs: BriefRepository,
    private readonly articles: PublishedArticles,
    private readonly media: BriefMedia,
    private readonly views: BriefViews,
    private readonly after: AfterBriefChange,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, id: string, input: SaveBriefInput): Promise<BriefView> {
    requirePermission(actor, MANAGE_BRIEF);
    const now = this.clock.now();
    const brief = await this.tx.run(async () => {
      const loaded = await loadBrief(this.briefs, id);
      if (loaded.version !== new Date(input.version).toISOString()) throw new BriefChangedError();
      const expectedVersion = loaded.props.updatedAt;
      const changed: string[] = [];
      if (input.items !== undefined) {
        await this.assertArticlesPublished(loaded, input.items);
        loaded.replaceItems(input.items, now);
        changed.push("items");
      }
      const audioChanged = input.audioMediaId !== undefined && input.audioMediaId !== loaded.props.audioMediaId;
      if (audioChanged) {
        if (input.audioMediaId) await this.assertAudioFits(input.audioMediaId);
        loaded.setAudio(input.audioMediaId ?? null, now);
        changed.push("audio");
      }
      await this.briefs.save(loaded, { expectedVersion });
      if (audioChanged) await this.media.recordAudio(loaded.id, loaded.props.audioMediaId ? [loaded.props.audioMediaId] : []);
      await this.audit.record({ actorId: actor.id, action: "brief_updated", entityType: "daily_brief", entityId: loaded.id, details: { changed } });
      return loaded;
    });
    if (brief.isPublicAt(now)) await this.after.changed(brief);
    return this.views.view(brief, now);
  }

  /** Every linked article must be published in the brief's language. */
  private async assertArticlesPublished(brief: DailyBrief, items: readonly BriefItemText[]): Promise<void> {
    const linked = items.flatMap((item) => (item.articleId ? [item.articleId] : []));
    if (linked.length === 0) return;
    const published = new Set((await this.articles.cardsByIds({ ids: linked, language: brief.props.language })).map((card) => card.articleId));
    const missing = items.flatMap((item, index) => (item.articleId && !published.has(item.articleId) ? [index] : []));
    if (missing.length > 0) throw new BriefArticleNotPublishedError(missing);
  }

  private async assertAudioFits(mediaId: string): Promise<void> {
    await assertAudioUsable(this.media, mediaId);
    const audio = await this.media.audio(mediaId);
    if (audio && audio.bytes > MAX_BRIEF_AUDIO_BYTES) throw new BriefAudioTooLargeError(MAX_BRIEF_AUDIO_BYTES);
  }
}
