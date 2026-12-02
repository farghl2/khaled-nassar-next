import type { ArticleType } from "@/shared/vocabulary/article-types";
import { ArticleArchivedError, ArticleContentInvalidError, TranslationExistsError, TranslationNotFoundError } from "./article-errors";
import { ArticleTranslation } from "./article-translation";
import { optionalText, EMPTY_COPY, type Language, type WorkingCopy } from "./working-copy";

export type ArticleLayout = "standard" | "long_read";

export const MAX_TAGS = 15;

export type ArticleProps = {
  id: string;
  slug: string | null;
  originalLanguage: Language;
  type: ArticleType | null;
  sectionId: string | null;
  tagIds: string[];
  featuredImageId: string | null;
  layout: ArticleLayout;
  isSponsored: boolean;
  sponsorName: string | null;
  adsDisabled: boolean;
  authorIds: string[];
  createdBy: string;
  archivedAt: Date | null;
  clientRequestId: string | null;
  /** The saved row's version; a save from an older one is refused (two requests at once). */
  rowVersion: number;
  createdAt: Date;
  updatedAt: Date;
};

/** The fields both languages share (spec 03 §2.4). */
export type SharedSettings = {
  type?: ArticleType | null;
  sectionId?: string | null;
  tagIds?: string[];
  featuredImageId?: string | null;
  isSponsored?: boolean;
  sponsorName?: string | null;
  adsDisabled?: boolean;
};

/** What a revision keeps of the shared fields, so a past version shows as it was (§3.3). */
export type SharedSnapshot = {
  slug: string | null;
  type: ArticleType | null;
  sectionId: string | null;
  tagIds: string[];
  featuredImageId: string | null;
};

/**
 * The article aggregate (spec 03 §3.1): what both languages share, plus one translation per language.
 * Archiving takes every language offline; an archived article can't change until restored.
 */
export class Article {
  constructor(
    public props: ArticleProps,
    public translations: ArticleTranslation[],
  ) {}

  static create(input: {
    id: string;
    translationId: string;
    language: Language;
    type?: ArticleType | null;
    sectionId?: string | null;
    createdBy: string;
    clientRequestId?: string | null;
    copy?: WorkingCopy;
    now: Date;
  }): Article {
    const translation = ArticleTranslation.createDraft({
      id: input.translationId,
      language: input.language,
      createdBy: input.createdBy,
      copy: input.copy ?? EMPTY_COPY,
      now: input.now,
    });
    return new Article(
      {
        id: input.id,
        slug: null,
        originalLanguage: input.language,
        type: input.type ?? null,
        sectionId: input.sectionId ?? null,
        tagIds: [],
        featuredImageId: null,
        layout: "standard",
        isSponsored: false,
        sponsorName: null,
        adsDisabled: false,
        authorIds: [input.createdBy],
        createdBy: input.createdBy,
        archivedAt: null,
        clientRequestId: input.clientRequestId ?? null,
        rowVersion: 0,
        createdAt: input.now,
        updatedAt: input.now,
      },
      [translation],
    );
  }

  get id(): string {
    return this.props.id;
  }

  get isArchived(): boolean {
    return this.props.archivedAt !== null;
  }

  /** At least one language is published now. */
  get isLive(): boolean {
    return this.translations.some((translation) => translation.isPublished);
  }

  /** At least one language was ever published: slug changes then need a redirect (§4 ChangeSlug). */
  get wasEverPublished(): boolean {
    return this.translations.some((translation) => translation.wasEverPublished);
  }

  isAuthor(userId: string): boolean {
    return this.props.createdBy === userId || this.props.authorIds.includes(userId);
  }

  translation(language: Language): ArticleTranslation {
    const found = this.translations.find((translation) => translation.props.language === language);
    if (!found) throw new TranslationNotFoundError();
    return found;
  }

  findTranslation(language: Language): ArticleTranslation | null {
    return this.translations.find((translation) => translation.props.language === language) ?? null;
  }

  otherTranslation(language: Language): ArticleTranslation | null {
    return this.translations.find((translation) => translation.props.language !== language) ?? null;
  }

  assertNotArchived(): void {
    if (this.isArchived) throw new ArticleArchivedError();
  }

  addTranslation(input: { id: string; language: Language; createdBy: string; now: Date }): ArticleTranslation {
    this.assertNotArchived();
    if (this.findTranslation(input.language)) throw new TranslationExistsError();
    const translation = ArticleTranslation.createDraft({ ...input, copy: EMPTY_COPY });
    this.translations.push(translation);
    this.props.updatedAt = input.now;
    return translation;
  }

  updateSettings(settings: SharedSettings, now: Date): void {
    this.assertNotArchived();
    if (settings.type !== undefined) this.props.type = settings.type;
    if (settings.sectionId !== undefined) this.props.sectionId = settings.sectionId;
    if (settings.tagIds !== undefined) {
      const tagIds = [...new Set(settings.tagIds)];
      if (tagIds.length > MAX_TAGS) throw new ArticleContentInvalidError("tagIds", "too_many");
      this.props.tagIds = tagIds;
    }
    if (settings.featuredImageId !== undefined) this.props.featuredImageId = settings.featuredImageId;
    if (settings.isSponsored !== undefined) this.props.isSponsored = settings.isSponsored;
    if (settings.sponsorName !== undefined) this.props.sponsorName = optionalText(settings.sponsorName, 120, "sponsorName");
    if (settings.adsDisabled !== undefined) this.props.adsDisabled = settings.adsDisabled;
    this.props.updatedAt = now;
  }

  /** Slug rules and uniqueness are checked by the use case; this only records the new slug. */
  setSlug(slug: string, now: Date): void {
    this.assertNotArchived();
    this.props.slug = slug;
    this.props.updatedAt = now;
  }

  /** §3.2: published → unpublished, scheduled → draft, then archived. */
  archive(now: Date): void {
    this.assertNotArchived();
    for (const translation of this.translations) translation.takeOffline(now);
    this.props.archivedAt = now;
    this.props.updatedAt = now;
  }

  restore(now: Date): void {
    if (!this.isArchived) return;
    this.props.archivedAt = null;
    this.props.updatedAt = now;
  }

  /** After the original language publishes an update or correction, the other language is flagged (§3.4). */
  originalChanged(language: Language, now: Date): void {
    if (language !== this.props.originalLanguage) return;
    this.otherTranslation(language)?.flagDrift(now);
  }

  sharedSnapshot(): SharedSnapshot {
    const { slug, type, sectionId, tagIds, featuredImageId } = this.props;
    return { slug, type, sectionId, tagIds: [...tagIds], featuredImageId };
  }
}
