import { isSlug } from "@/shared/vocabulary/slug";
import {
  fieldInvalid,
  type ReadinessItem,
  StoryFileNotDeletableError,
  StoryFileNotReadyError,
  StoryFileSlugInvalidError,
  StoryFileStatusConflictError,
} from "./story-file-errors";
import { cleanText, type Language, LANGUAGES } from "./text";

export const NAME_MIN = 2;
export const NAME_MAX = 80;
export const DESCRIPTION_MAX = 300;
export const WHERE_MAX = 600;
/** An article can be in up to 3 files (spec 05 §2.1). */
export const MAX_FILES_PER_ARTICLE = 3;
/** Above this many active files, create, make public and reopen warn (A-FILE-01). */
export const ACTIVE_FILES_WARNING_ABOVE = 6;

export type StoryFileStatus = "draft" | "active" | "closed";

export interface StoryFileProps {
  id: string;
  slug: string | null;
  nameAr: string | null;
  nameEn: string | null;
  descriptionAr: string | null;
  descriptionEn: string | null;
  whereAr: string | null;
  whereEn: string | null;
  whereUpdatedAt: Date | null;
  imageId: string | null;
  status: StoryFileStatus;
  activatedAt: Date | null;
  closedAt: Date | null;
  refreshFailedAt: Date | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

/** The text fields a journalist edits; `undefined` means "not sent", `null` or "" clears. */
export interface StoryFileText {
  nameAr?: string | null;
  nameEn?: string | null;
  descriptionAr?: string | null;
  descriptionEn?: string | null;
  whereAr?: string | null;
  whereEn?: string | null;
}

export interface StoryFileChanges extends StoryFileText {
  imageId?: string | null;
}

export type StoryFileWarning = "MANY_ACTIVE_FILES";

/** Checks a story file slug's shape; uniqueness and reservation are checked by use cases (§3.2). */
export function parseStoryFileSlug(value: string): string {
  if (!isSlug(value)) throw new StoryFileSlugInvalidError();
  return value;
}

/** "More than 6 active files" warning, given the active count after the change (A-FILE-01). */
export function activeFilesWarnings(activeCount: number): StoryFileWarning[] {
  return activeCount > ACTIVE_FILES_WARNING_ABOVE ? ["MANY_ACTIVE_FILES"] : [];
}

const capitalised = (language: Language) => (language === "ar" ? "Ar" : "En");

function cleanAll(text: Required<StoryFileText>): Required<StoryFileText> {
  const cleaned = {
    nameAr: cleanText("nameAr", text.nameAr, NAME_MAX, NAME_MIN),
    nameEn: cleanText("nameEn", text.nameEn, NAME_MAX, NAME_MIN),
    descriptionAr: cleanText("descriptionAr", text.descriptionAr, DESCRIPTION_MAX),
    descriptionEn: cleanText("descriptionEn", text.descriptionEn, DESCRIPTION_MAX),
    whereAr: cleanText("whereAr", text.whereAr, WHERE_MAX),
    whereEn: cleanText("whereEn", text.whereEn, WHERE_MAX),
  };
  for (const language of LANGUAGES) {
    const suffix = capitalised(language);
    const name = cleaned[`name${suffix}`];
    if (!name && (cleaned[`where${suffix}`] || cleaned[`description${suffix}`])) {
      throw fieldInvalid(`name${suffix}`, "required", "Add the name in this language first");
    }
  }
  if (!cleaned.nameAr && !cleaned.nameEn) throw fieldInvalid("nameAr", "required", "Add a name in at least one language");
  return cleaned;
}

/**
 * A story file (spec 05 §3.1): one page per ongoing issue. Starts as a draft, goes public once it has
 * a slug, an image and one complete language, and can then be closed and reopened, never deleted.
 */
export class StoryFile {
  constructor(public props: StoryFileProps) {}

  static create(input: StoryFileText & { id: string; slug?: string | null; imageId?: string | null; createdBy: string; now: Date }): StoryFile {
    const text = cleanAll({
      nameAr: input.nameAr ?? null,
      nameEn: input.nameEn ?? null,
      descriptionAr: input.descriptionAr ?? null,
      descriptionEn: input.descriptionEn ?? null,
      whereAr: input.whereAr ?? null,
      whereEn: input.whereEn ?? null,
    });
    const slug = input.slug ? parseStoryFileSlug(input.slug) : null;
    return new StoryFile({
      id: input.id,
      slug,
      ...text,
      whereUpdatedAt: text.whereAr || text.whereEn ? input.now : null,
      imageId: input.imageId ?? null,
      status: "draft",
      activatedAt: null,
      closedAt: null,
      refreshFailedAt: null,
      createdBy: input.createdBy,
      createdAt: input.now,
      updatedAt: input.now,
    });
  }

  get hasBeenPublic(): boolean {
    return this.props.activatedAt !== null;
  }

  /** Name and "Where things stand" exist in the language (§3.1). */
  isComplete(language: Language): boolean {
    const suffix = capitalised(language);
    return Boolean(this.props[`name${suffix}`] && this.props[`where${suffix}`]);
  }

  name(language: Language): string | null {
    return this.props[`name${capitalised(language)}`];
  }

  /** What "Make public" still needs; empty when ready. */
  missingForPublic(): ReadinessItem[] {
    const missing: ReadinessItem[] = [];
    if (!this.props.slug) missing.push("slug");
    if (!this.props.imageId) missing.push("image");
    if (!LANGUAGES.some((language) => this.isComplete(language))) missing.push("language");
    return missing;
  }

  /** Applies text and image changes. Returns whether "Where things stand" changed value. */
  update(changes: StoryFileChanges, now: Date): { whereChanged: boolean } {
    const merged = cleanAll({
      nameAr: changes.nameAr !== undefined ? changes.nameAr : this.props.nameAr,
      nameEn: changes.nameEn !== undefined ? changes.nameEn : this.props.nameEn,
      descriptionAr: changes.descriptionAr !== undefined ? changes.descriptionAr : this.props.descriptionAr,
      descriptionEn: changes.descriptionEn !== undefined ? changes.descriptionEn : this.props.descriptionEn,
      whereAr: changes.whereAr !== undefined ? changes.whereAr : this.props.whereAr,
      whereEn: changes.whereEn !== undefined ? changes.whereEn : this.props.whereEn,
    });
    let imageId = this.props.imageId;
    if (changes.imageId !== undefined) {
      if (changes.imageId === null && this.props.status !== "draft") throw fieldInvalid("imageId", "required", "A public file needs an image");
      imageId = changes.imageId;
    }
    const whereChanged = merged.whereAr !== this.props.whereAr || merged.whereEn !== this.props.whereEn;
    // A public file must stay complete in at least one language.
    if (this.props.status !== "draft" && !LANGUAGES.some((language) => merged[`name${capitalised(language)}`] && merged[`where${capitalised(language)}`])) {
      throw fieldInvalid("whereAr", "required", "A public file needs a name and \"Where things stand\" in at least one language");
    }
    this.props = {
      ...this.props,
      ...merged,
      imageId,
      whereUpdatedAt: whereChanged ? now : this.props.whereUpdatedAt,
      updatedAt: now,
    };
    return { whereChanged };
  }

  /** Sets the slug after its shape is checked; the use case checks uniqueness and redirects. */
  changeSlug(slug: string, now: Date): { from: string | null; to: string } {
    const to = parseStoryFileSlug(slug);
    const from = this.props.slug;
    this.props = { ...this.props, slug: to, updatedAt: now };
    return { from, to };
  }

  /** draft → active: needs slug, image and one complete language. Sets `activatedAt` once. */
  makePublic(now: Date): void {
    if (this.props.status !== "draft") throw new StoryFileStatusConflictError();
    const missing = this.missingForPublic();
    if (missing.length > 0) throw new StoryFileNotReadyError(missing);
    this.props = { ...this.props, status: "active", activatedAt: this.props.activatedAt ?? now, updatedAt: now };
  }

  close(now: Date): void {
    if (this.props.status !== "active") throw new StoryFileStatusConflictError();
    this.props = { ...this.props, status: "closed", closedAt: now, updatedAt: now };
  }

  reopen(now: Date): void {
    if (this.props.status !== "closed") throw new StoryFileStatusConflictError();
    this.props = { ...this.props, status: "active", closedAt: null, updatedAt: now };
  }

  /** Only a draft that was never public can be deleted; a public file is closed instead. */
  assertDeletable(): void {
    if (this.props.status !== "draft" || this.hasBeenPublic) throw new StoryFileNotDeletableError();
  }

  markRefreshFailed(now: Date): void {
    this.props = { ...this.props, refreshFailedAt: now };
  }

  clearRefreshFailed(): void {
    this.props = { ...this.props, refreshFailedAt: null };
  }
}
