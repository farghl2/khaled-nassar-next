import { can, type Actor } from "@/server/platform/permissions/actor";
import type { ArticleEditorView, ArticleListItem, EditorTranslation, SaveWorkingCopyResult } from "@/shared/contracts/articles.contract";
import type { Article } from "../domain/article";
import type { ArticleTranslation } from "../domain/article-translation";
import type { MissingRequirement } from "../domain/article-errors";
import { mediaIdsInBody } from "../domain/body-blocks";
import { answerReadiness, missingRequirements, type AnswerReadiness } from "../domain/publish-rules";
import { prefill } from "../domain/working-copy";
import { canEdit } from "./article-access";
import { NoStoryFiles, type ArticleStoryFiles, type ArticleTaxonomy, type MediaGateway } from "./ports/article-ports";

const iso = (date: Date | null): string | null => (date ? date.toISOString() : null);

export type TranslationChecks = { requirements: MissingRequirement[]; answerReadiness: AnswerReadiness };

/**
 * Builds what the editor shows (spec 03 §5): the article, each language's working copy, and the
 * server's own requirement and readiness checks, so the dashboard never re-implements them.
 */
export class ArticleEditorAssembler {
  constructor(
    private readonly taxonomy: ArticleTaxonomy,
    private readonly media: MediaGateway,
    private readonly storyFiles: ArticleStoryFiles = new NoStoryFiles(),
  ) {}

  async checks(article: Article, translation: ArticleTranslation): Promise<TranslationChecks> {
    const { props } = article;
    const featured = props.featuredImageId ? await this.media.check(props.featuredImageId, "image", "featured_image") : null;
    const notReady: string[] = [];
    for (const id of mediaIdsInBody(translation.props.copy.body)) {
      if (!(await this.media.check(id, "image")).ok) notReady.push(id);
    }
    const tags = props.tagIds.length ? (await this.taxonomy.resolveTags(props.tagIds)).tags : [];
    const copy = translation.props.copy;
    return {
      requirements: missingRequirements(copy, {
        type: props.type,
        sectionId: props.sectionId,
        slug: props.slug,
        featuredImageId: props.featuredImageId,
        featuredImageUsable: featured?.ok ?? false,
        isSponsored: props.isSponsored,
        sponsorName: props.sponsorName,
        bodyMediaNotReady: notReady,
      }),
      answerReadiness: answerReadiness(copy, {
        type: props.type,
        tagKinds: tags.map((tag) => tag.kind),
        storyFile: { linked: props.storyFileIds.length > 0, activeFilesExist: (await this.storyFiles.countActive()) > 0 },
      }),
    };
  }

  async view(article: Article, actor: Actor, warnings: string[] = []): Promise<ArticleEditorView> {
    const { props } = article;
    const editable = canEdit(actor, article) && !article.isArchived;
    const translations: EditorTranslation[] = [];
    const tags = props.tagIds.length ? (await this.taxonomy.resolveTags(props.tagIds)).tags : [];
    const sections = await this.taxonomy.listSections();
    const storyFiles = props.storyFileIds.length ? await this.storyFiles.refs(props.storyFileIds) : [];
    for (const translation of article.translations) {
      translations.push(this.translationView(translation, actor, await this.checks(article, translation)));
    }
    return {
      id: props.id,
      slug: props.slug,
      originalLanguage: props.originalLanguage,
      type: props.type,
      sectionId: props.sectionId,
      tagIds: props.tagIds,
      storyFileIds: props.storyFileIds,
      featuredImageId: props.featuredImageId,
      isSponsored: props.isSponsored,
      sponsorName: props.sponsorName,
      adsDisabled: props.adsDisabled,
      archivedAt: iso(props.archivedAt),
      isLive: article.isLive,
      wasEverPublished: article.wasEverPublished,
      translations,
      tags: tags.map(({ id, kind, nameAr, nameEn }) => ({ id, kind: kind as "person" | "organisation" | "place" | "topic", nameAr, nameEn })),
      storyFiles: props.storyFileIds.flatMap((id) => {
        const file = storyFiles.find((ref) => ref.id === id);
        return file ? [{ id: file.id, nameAr: file.nameAr, nameEn: file.nameEn, status: file.status }] : [];
      }),
      options: { sections: sections.map(({ id, nameAr, nameEn }) => ({ id, nameAr, nameEn })) },
      can: {
        edit: editable,
        publish: editable && can(actor, "publish"),
        submit: editable && can(actor, "draft") && !can(actor, "publish"),
        correct: editable && can(actor, "corrections"),
        translate: editable && can(actor, "translate"),
        archive: can(actor, "delete"),
        breaking: can(actor, "breaking"),
        pinLeadStory: can(actor, "siteNav"),
      },
      warnings,
    };
  }

  translationView(translation: ArticleTranslation, actor: Actor, checks: TranslationChecks): EditorTranslation {
    const p = translation.props;
    return {
      id: p.id,
      language: p.language,
      status: p.status,
      copy: p.copy,
      prefill: prefill(p.copy),
      cardLine: p.cardLine,
      workingVersion: p.workingVersion,
      hasUnpublishedChanges: p.hasUnpublishedChanges,
      scheduledAt: iso(p.scheduledAt),
      firstPublishedAt: iso(p.firstPublishedAt),
      visibleUpdatedAt: iso(p.visibleUpdatedAt),
      rejectionReason: p.rejectionReason,
      originalChangedAt: iso(p.originalChangedAt),
      refreshFailed: p.refreshFailedAt !== null,
      wordCount: p.wordCount,
      readingMinutes: p.readingMinutes,
      lock: p.lock ? { userName: p.lock.userName, until: p.lock.until.toISOString(), mine: p.lock.userId === actor.id } : null,
      requirements: checks.requirements,
      answerReadiness: checks.answerReadiness,
    };
  }
}

export function saveResult(translation: ArticleTranslation, checks: TranslationChecks): SaveWorkingCopyResult {
  const p = translation.props;
  return {
    workingVersion: p.workingVersion,
    savedAt: p.updatedAt.toISOString(),
    hasUnpublishedChanges: p.hasUnpublishedChanges,
    wordCount: p.wordCount,
    readingMinutes: p.readingMinutes,
    requirements: checks.requirements,
    answerReadiness: checks.answerReadiness,
  };
}

export function toListItem(article: Article, views: Map<string, number>): ArticleListItem {
  const { props } = article;
  return {
    id: props.id,
    slug: props.slug,
    type: props.type,
    sectionId: props.sectionId,
    archivedAt: iso(props.archivedAt),
    translations: article.translations.map((translation) => ({
      language: translation.props.language,
      status: translation.props.status,
      title: translation.props.copy.title,
      firstPublishedAt: iso(translation.props.firstPublishedAt),
      scheduledAt: iso(translation.props.scheduledAt),
      hasUnpublishedChanges: translation.props.hasUnpublishedChanges,
      originalChangedAt: iso(translation.props.originalChangedAt),
    })),
    views7d: views.get(props.id) ?? null,
    updatedAt: props.updatedAt.toISOString(),
  };
}
