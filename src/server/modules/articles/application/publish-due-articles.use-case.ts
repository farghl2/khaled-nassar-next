import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { ArticleRepository } from "../domain/article-repository";
import type { AfterPublicChange } from "./after-public-change";
import type { BreakingAnnouncements } from "./ports/article-ports";
import { refreshTagsFor } from "./refresh-tags";

const BATCH = 50;

/**
 * Publishes scheduled translations whose time has come (F-S04), each in its own transaction with
 * its row locked (FOR UPDATE SKIP LOCKED), so two runs at once never publish twice. A missed run is
 * caught up by the next one. Called every minute by the external cron, nightly by Vercel Cron, and
 * after public visits as a backup (spec 03 §2.3).
 */
export class PublishDueArticles {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly after: AfterPublicChange,
    private readonly breaking: BreakingAnnouncements,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
    private readonly clock: ClockPort,
  ) {}

  async execute(): Promise<{ published: number }> {
    let published = 0;
    for (;;) {
      const done = await this.tx.run(async () => {
        const [due] = await this.articles.findDueScheduled(this.clock.now(), 1);
        if (!due) return null;
        const article = await this.articles.findById(due.articleId);
        const translation = article?.findTranslation(due.language);
        if (!article || translation?.status !== "scheduled") return null;
        const revisionId = translation.publishScheduled(this.clock.now());
        await this.articles.save(article);
        await this.audit.record({ actorId: null, action: "article_published_on_schedule", entityType: "article_translation", entityId: translation.props.id, revisionId });
        return { article, language: due.language };
      });
      if (!done) break;
      published += 1;
      await this.after.run(done.article.id, [done.language], refreshTagsFor(done.article, [done.language]));
      if (done.article.props.type === "breaking") await this.breaking.published({ articleId: done.article.id, language: done.language, actorId: null });
      if (published >= BATCH) break;
    }
    return { published };
  }
}
