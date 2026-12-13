import type {
  ArticleEditorView,
  ArticleLanguage,
  EditorTranslation,
  RevisionSummary,
  SaveWorkingCopyRequest,
  SaveWorkingCopyResult,
  SlugCheck,
  UpdateArticleSettingsRequest,
  WorkingCopyDto,
} from "@/shared/contracts/articles.contract";
import type { BodyBlockDto, InlineRunDto } from "@/shared/contracts/article-blocks.contract";

export type {
  ArticleEditorView,
  ArticleLanguage,
  BodyBlockDto,
  EditorTranslation,
  InlineRunDto,
  RevisionSummary,
  SaveWorkingCopyRequest,
  SaveWorkingCopyResult,
  SlugCheck,
  UpdateArticleSettingsRequest,
  WorkingCopyDto,
};

export type WorkingCopyPatch = Omit<SaveWorkingCopyRequest, "baseVersion" | "lockToken">;

export type SaveState = "saved" | "saving" | "offline" | "conflict" | "error";

/** Slots the page fills with other features (features never import each other, ADR 011). */
export interface EditorSlots {
  renderMediaPicker: (props: { open: boolean; onOpenChange: (open: boolean) => void; onSelect: (item: { id: string }) => void }) => React.ReactNode;
  /** Spec 04's TagPicker, passed in by the page. */
  renderTagPicker?: (props: { value: EditorTag[]; onChange: (tags: EditorTag[]) => void; disabled: boolean }) => React.ReactNode;
  /** Spec 05's StoryFilePicker, passed in by the page. */
  renderStoryFilePicker?: (props: { value: EditorStoryFile[]; onChange: (files: EditorStoryFile[]) => void; disabled: boolean }) => React.ReactNode;
  /** Spec 06's BreakingReplaceNotice, shown in the publish dialog of a breaking article. */
  renderBreakingNotice?: (props: { language: ArticleLanguage }) => React.ReactNode;
}

export type EditorStoryFile = ArticleEditorView["storyFiles"][number];

export type EditorTag = { id: string; nameAr: string; nameEn: string; kind: "person" | "organisation" | "place" | "topic" };

/** Codes the server sends (spec 03 §3.6, §3.8); each has a locale key. */
export type RequirementCode = "HEADLINE" | "WHAT_HAPPENED" | "SECTION" | "TYPE" | "FEATURED_IMAGE" | "SLUG" | "SOURCES" | "SPONSOR" | "MEDIA_READY";
export type ReadinessCode = "HEADLINE_NAMES_TOPIC" | "FIRST_POINT_ONE_SENTENCE" | "SOURCE_WITH_LINK" | "ENTITY_TAG" | "META_DESCRIPTION" | "QUESTION_HEADING" | "STORY_FILE";
