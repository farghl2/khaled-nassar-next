import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { InvalidInputError } from "@/server/platform/errors/application-errors";
import { requireOwner, type Actor } from "@/server/platform/permissions/actor";
import type { ChecklistQuestionDto } from "@/shared/contracts/public-articles.contract";
import type { ChecklistQuestionRepository } from "../domain/article-repository";

/**
 * Edit the pre-publish checklist (A-ART-06): owner only, because the questions are a legal matter.
 * Questions left out become inactive, never deleted, so past answers keep their link.
 */
export class ReplaceChecklistQuestions {
  constructor(
    private readonly questions: ChecklistQuestionRepository,
    private readonly audit: AuditLog,
    private readonly tx: TransactionRunner,
  ) {}

  async execute(actor: Actor, input: { questions: ChecklistQuestionDto[] }): Promise<ChecklistQuestionDto[]> {
    requireOwner(actor);
    const cleaned = input.questions.map((question, index) => {
      const textAr = question.textAr.trim();
      const textEn = question.textEn.trim();
      if (!textAr || !textEn || textAr.length > 300 || textEn.length > 300) {
        throw new InvalidInputError("VALIDATION_FAILED", "Each question needs Arabic and English text (up to 300 characters)", { [`questions.${index}`]: ["text"] });
      }
      return { ...question, textAr, textEn, position: index + 1 };
    });
    if (!cleaned.some((question) => question.isActive)) {
      throw new InvalidInputError("VALIDATION_FAILED", "Keep at least one active question", { questions: ["empty"] });
    }
    const before = await this.questions.list();
    await this.tx.run(async () => {
      await this.questions.replace(cleaned);
      await this.audit.record({ actorId: actor.id, action: "checklist_questions_changed", entityType: "checklist_question", details: { before, after: cleaned } });
    });
    return this.questions.list();
  }
}
