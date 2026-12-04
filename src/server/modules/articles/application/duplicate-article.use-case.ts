import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { ArticleEditorView } from "@/shared/contracts/articles.contract";
import { Article } from "../domain/article";
import type { ArticleRepository } from "../domain/article-repository";
import { assertCanSee } from "./article-access";
import type { ArticleEditorAssembler } from "./article-editor-view";
import { NoStoryFiles, type ArticleStoryFiles, type MediaGateway } from "./ports/article-ports";
import { mediaIdsInBody } from "../domain/body-blocks";

/** "Duplicate as draft" (A-ART-03, F-J02): everything except the slug, statuses and versions. */
export class DuplicateArticle {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly editor: ArticleEditorAssembler,
    private readonly media: MediaGateway,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
    private readonly storyFiles: ArticleStoryFiles = new NoStoryFiles(),
  ) {}

  async execute(actor: Actor, id: string): Promise<ArticleEditorView> {
    requirePermission(actor, "draft");
    const source = assertCanSee(actor, await this.articles.findById(id));
    const now = this.clock.now();
    const [first, ...rest] = [...source.translations].sort((a) => (a.props.language === source.props.originalLanguage ? -1 : 1));
    const copy = Article.create({
      id: this.ids.newId(),
      translationId: this.ids.newId(),
      language: first!.props.language,
      type: source.props.type === "breaking" ? null : source.props.type,
      sectionId: source.props.sectionId,
      createdBy: actor.id,
      copy: structuredClone(first!.props.copy),
      now,
    });
    const { tagIds, featuredImageId, isSponsored, sponsorName, adsDisabled } = source.props;
    // The copy is a new link, so it joins only files that are still open (spec 05 §2.12 row 3).
    const storyFileIds = (await this.storyFiles.refs(source.props.storyFileIds)).filter((file) => file.status !== "closed").map((file) => file.id);
    copy.updateSettings({ tagIds, storyFileIds, featuredImageId, isSponsored, sponsorName, adsDisabled }, now);
    for (const translation of rest) {
      copy.addTranslation({ id: this.ids.newId(), language: translation.props.language, createdBy: actor.id, now }).restoreCopy(structuredClone(translation.props.copy), now);
    }
    await this.tx.run(async () => {
      await this.articles.save(copy);
      if (storyFileIds.length > 0) await this.storyFiles.syncTimeline(copy.id, storyFileIds, actor.id);
      if (featuredImageId) await this.media.recordUsage("article", copy.id, "featured_image", [featuredImageId]);
      for (const translation of copy.translations) {
        const ids = mediaIdsInBody(translation.props.copy.body);
        if (ids.length) await this.media.recordUsage("article_translation", translation.props.id, "body", ids);
      }
      await this.audit.record({ actorId: actor.id, action: "article_duplicated", entityType: "article", entityId: copy.id, details: { from: source.id } });
    });
    return this.editor.view(copy, actor);
  }
}
