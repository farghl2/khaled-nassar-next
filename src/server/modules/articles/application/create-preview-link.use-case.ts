import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import type { Actor } from "@/server/platform/permissions/actor";
import type { ArticleRepository, PreviewLinkRepository } from "../domain/article-repository";
import type { Language } from "../domain/working-copy";
import { assertCanEdit } from "./article-access";
import type { PreviewTokens } from "./ports/article-ports";

export const PREVIEW_LINK_MS = 24 * 60 * 60 * 1000;

/** A secret preview link for a reviewer, valid 24 hours (A-ART-04). The token is shown once. */
export class CreatePreviewLink {
  constructor(
    private readonly articles: ArticleRepository,
    private readonly links: PreviewLinkRepository,
    private readonly tokens: PreviewTokens,
    private readonly audit: AuditLog,
    private readonly ids: IdGenerator,
    private readonly clock: ClockPort,
    private readonly siteUrl: string,
  ) {}

  async execute(actor: Actor, input: { id: string; language: Language }): Promise<{ id: string; url: string; expiresAt: string }> {
    const article = assertCanEdit(actor, await this.articles.findById(input.id));
    const translation = article.translation(input.language);
    const token = this.tokens.random();
    const now = this.clock.now();
    const link = { id: this.ids.newId(), translationId: translation.props.id, tokenHash: this.tokens.hash(token), expiresAt: new Date(now.getTime() + PREVIEW_LINK_MS), createdBy: actor.id, createdAt: now };
    await this.links.add(link);
    await this.audit.record({ actorId: actor.id, action: "article_preview_link_created", entityType: "article_translation", entityId: translation.props.id });
    return { id: link.id, url: new URL(`/${input.language}/preview/${token}`, this.siteUrl).toString(), expiresAt: link.expiresAt.toISOString() };
  }
}
