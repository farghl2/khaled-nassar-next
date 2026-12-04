import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { activePrismaClient } from "@/server/platform/database/prisma-transaction-runner";
import type { KeyQuestion as KeyQuestionRow } from "@/server/platform/database/generated/client";
import { KeyQuestion } from "../domain/key-question";
import type { KeyQuestionRepository } from "../domain/repositories";

function toDomain(row: KeyQuestionRow): KeyQuestion {
  return new KeyQuestion({
    id: row.id,
    storyFileId: row.storyFileId,
    questionAr: row.questionAr,
    answerAr: row.answerAr,
    questionEn: row.questionEn,
    answerEn: row.answerEn,
    supportingArticleId: row.supportingArticleId,
    position: row.position,
    answerUpdatedAt: row.answerUpdatedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

/** Key questions in PostgreSQL (spec 05 §6). */
export class PrismaKeyQuestionRepository implements KeyQuestionRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db() {
    return activePrismaClient(this.prisma);
  }

  async findById(id: string): Promise<KeyQuestion | null> {
    const row = await this.db.keyQuestion.findUnique({ where: { id } });
    return row ? toDomain(row) : null;
  }

  async listForFile(storyFileId: string): Promise<KeyQuestion[]> {
    const rows = await this.db.keyQuestion.findMany({ where: { storyFileId }, orderBy: { position: "asc" } });
    return rows.map(toDomain);
  }

  async countForFile(storyFileId: string): Promise<number> {
    return this.db.keyQuestion.count({ where: { storyFileId } });
  }

  async save(question: KeyQuestion): Promise<void> {
    const { id, createdAt, ...data } = question.props;
    await this.db.keyQuestion.upsert({ where: { id }, create: { id, createdAt, ...data }, update: data });
  }

  /**
   * Rewrites positions without breaking `UNIQUE (story_file_id, position)` midway: first every row
   * moves to a negative position, then to its final one. Run it inside a transaction.
   */
  async saveOrder(questions: readonly KeyQuestion[]): Promise<void> {
    for (const question of questions) {
      await this.db.keyQuestion.update({ where: { id: question.props.id }, data: { position: -question.props.position } });
    }
    for (const question of questions) {
      await this.db.keyQuestion.update({ where: { id: question.props.id }, data: { position: question.props.position, updatedAt: question.props.updatedAt } });
    }
  }

  async delete(id: string): Promise<void> {
    await this.db.keyQuestion.delete({ where: { id } });
  }
}
