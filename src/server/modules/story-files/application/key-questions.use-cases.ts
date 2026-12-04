import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import { KeyQuestion, type KeyQuestionText } from "../domain/key-question";
import type { KeyQuestionRepository, StoryFileRepository } from "../domain/repositories";
import type { StoryFile } from "../domain/story-file";
import { KeyQuestionNotFoundError, SupportingArticleNotUsableError } from "../domain/story-file-errors";
import type { AfterFileChange } from "./after-file-change";
import { MANAGE_FILES } from "./permissions";
import type { LinkedArticles } from "./ports/story-file-ports";
import type { StoryFileReader } from "./story-file-reader";
import { loadFile } from "./story-file-support";
import { type KeyQuestionAdmin, toKeyQuestionAdmin } from "./story-file-views";

/** Shared steps of the key question use cases (spec 05 §3.4, §4). */
class QuestionSteps {
  constructor(
    readonly files: StoryFileRepository,
    readonly questions: KeyQuestionRepository,
    readonly articles: LinkedArticles,
    readonly reader: StoryFileReader,
    readonly after: AfterFileChange,
    readonly audit: AuditLog,
    readonly tx: TransactionRunner,
    readonly clock: ClockPort,
  ) {}

  /** The supporting article must exist and not be archived. */
  async assertUsable(articleId: string): Promise<void> {
    const facts = (await this.articles.facts([articleId])).get(articleId);
    if (!facts || facts.archived) throw new SupportingArticleNotUsableError();
  }

  async questionOf(fileId: string, questionId: string): Promise<KeyQuestion> {
    const question = await this.questions.findById(questionId);
    if (!question || question.props.storyFileId !== fileId) throw new KeyQuestionNotFoundError();
    return question;
  }

  async views(file: StoryFile, questions: readonly KeyQuestion[]): Promise<KeyQuestionAdmin[]> {
    const snapshot = await this.reader.snapshot(
      file,
      questions.map((question) => question.props.supportingArticleId),
    );
    return [...questions].sort((a, b) => a.props.position - b.props.position).map((question) => toKeyQuestionAdmin(question, snapshot));
  }

  async refresh(file: StoryFile): Promise<void> {
    if (file.props.status !== "draft") await this.after.run(file);
  }
}

export type QuestionDeps = ConstructorParameters<typeof QuestionSteps>;
export type KeyQuestionInput = KeyQuestionText & { supportingArticleId: string };

/** Adds a key question at the end; at most 8 (R-FILE-04). */
export class AddKeyQuestion {
  private readonly steps: QuestionSteps;

  constructor(
    private readonly ids: IdGenerator,
    ...deps: QuestionDeps
  ) {
    this.steps = new QuestionSteps(...deps);
  }

  async execute(actor: Actor, fileId: string, input: KeyQuestionInput): Promise<KeyQuestionAdmin> {
    requirePermission(actor, MANAGE_FILES);
    const { file, question } = await this.steps.tx.run(async () => {
      const loaded = await loadFile(this.steps.files, fileId);
      const created = KeyQuestion.create({
        ...input,
        id: this.ids.newId(),
        storyFileId: fileId,
        existingCount: await this.steps.questions.countForFile(fileId),
        now: this.steps.clock.now(),
      });
      await this.steps.assertUsable(input.supportingArticleId);
      await this.steps.questions.save(created);
      await this.steps.audit.record({ actorId: actor.id, action: "key_question_added", entityType: "story_file", entityId: fileId, details: { questionId: created.props.id } });
      return { file: loaded, question: created };
    });
    await this.steps.refresh(file);
    return (await this.steps.views(file, [question]))[0]!;
  }
}

export class UpdateKeyQuestion {
  private readonly steps: QuestionSteps;

  constructor(...deps: QuestionDeps) {
    this.steps = new QuestionSteps(...deps);
  }

  async execute(actor: Actor, fileId: string, questionId: string, changes: Partial<KeyQuestionInput>): Promise<KeyQuestionAdmin> {
    requirePermission(actor, MANAGE_FILES);
    const { file, question } = await this.steps.tx.run(async () => {
      const loaded = await loadFile(this.steps.files, fileId);
      const found = await this.steps.questionOf(fileId, questionId);
      if (changes.supportingArticleId && changes.supportingArticleId !== found.props.supportingArticleId) await this.steps.assertUsable(changes.supportingArticleId);
      found.update(changes, this.steps.clock.now());
      await this.steps.questions.save(found);
      await this.steps.audit.record({
        actorId: actor.id,
        action: "key_question_updated",
        entityType: "story_file",
        entityId: fileId,
        details: { questionId, fields: Object.keys(changes) },
      });
      return { file: loaded, question: found };
    });
    await this.steps.refresh(file);
    return (await this.steps.views(file, [question]))[0]!;
  }
}

/** Takes the file's full list of question ids; positions become 1…n (422 ORDER_MISMATCH otherwise). */
export class ReorderKeyQuestions {
  private readonly steps: QuestionSteps;

  constructor(...deps: QuestionDeps) {
    this.steps = new QuestionSteps(...deps);
  }

  async execute(actor: Actor, fileId: string, questionIds: readonly string[]): Promise<KeyQuestionAdmin[]> {
    requirePermission(actor, MANAGE_FILES);
    const { file, questions } = await this.steps.tx.run(async () => {
      const loaded = await loadFile(this.steps.files, fileId);
      const all = await this.steps.questions.listForFile(fileId);
      KeyQuestion.reorder(all, questionIds, this.steps.clock.now());
      await this.steps.questions.saveOrder(all);
      await this.steps.audit.record({ actorId: actor.id, action: "key_questions_reordered", entityType: "story_file", entityId: fileId });
      return { file: loaded, questions: all };
    });
    await this.steps.refresh(file);
    return this.steps.views(file, questions);
  }
}

/** Deletes a question; the others keep their order, renumbered 1…n. */
export class DeleteKeyQuestion {
  private readonly steps: QuestionSteps;

  constructor(...deps: QuestionDeps) {
    this.steps = new QuestionSteps(...deps);
  }

  async execute(actor: Actor, fileId: string, questionId: string): Promise<void> {
    requirePermission(actor, MANAGE_FILES);
    const file = await this.steps.tx.run(async () => {
      const loaded = await loadFile(this.steps.files, fileId);
      await this.steps.questionOf(fileId, questionId);
      await this.steps.questions.delete(questionId);
      const rest = await this.steps.questions.listForFile(fileId);
      KeyQuestion.reorder(
        rest,
        rest.map((question) => question.props.id),
        this.steps.clock.now(),
      );
      await this.steps.questions.saveOrder(rest);
      await this.steps.audit.record({ actorId: actor.id, action: "key_question_deleted", entityType: "story_file", entityId: fileId, details: { questionId } });
      return loaded;
    });
    await this.steps.refresh(file);
  }
}
