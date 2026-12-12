import type { Prisma } from "@/server/platform/database/generated/client";
import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { activePrismaClient } from "@/server/platform/database/prisma-transaction-runner";
import type { ChecklistQuestionRepository, CorrectionRepository, PublishedCorrectionRow, RevisionRepository } from "../domain/article-repository";
import type { Language } from "../domain/working-copy";
import type { ArticleRevision, Correction, RevisionKind, RevisionSnapshot } from "../domain/article-revision";
import type { ChecklistQuestion, RiskyAnswer } from "../domain/publish-rules";

const REVISION_INCLUDE = { checklistAnswers: true } as const satisfies Prisma.ArticleRevisionInclude;
type RevisionRow = Prisma.ArticleRevisionGetPayload<{ include: typeof REVISION_INCLUDE }>;

function toRevision(row: RevisionRow): ArticleRevision {
  return {
    id: row.id,
    translationId: row.articleTranslationId,
    version: row.version,
    kind: row.kind as RevisionKind,
    // Snapshots are written only by this repository, from the domain type.
    snapshot: row.snapshot as unknown as RevisionSnapshot,
    note: row.note,
    restoredFromId: row.restoredFromId,
    riskyConfirmed: row.riskyConfirmed,
    checklist: row.checklistAnswers.map((answer) => ({
      questionId: answer.questionId,
      answer: answer.answer,
      questionTextAr: answer.questionTextAr,
      questionTextEn: answer.questionTextEn,
    })),
    createdBy: row.createdById,
    createdAt: row.createdAt,
  };
}

/** Versions (spec 03 §2.2). Version numbers are 1, 2, 3… per translation, taken under a row lock. */
export class PrismaRevisionRepository implements RevisionRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db() {
    return activePrismaClient(this.prisma);
  }

  async add(revision: Omit<ArticleRevision, "version">): Promise<ArticleRevision> {
    // Locks the translation row so two saves can't take the same number.
    await this.db.$queryRaw`SELECT 1 FROM "article_translation" WHERE "id" = ${revision.translationId}::uuid FOR UPDATE`;
    const last = await this.db.articleRevision.aggregate({ where: { articleTranslationId: revision.translationId }, _max: { version: true } });
    const version = (last._max.version ?? 0) + 1;
    const row = await this.db.articleRevision.create({
      data: {
        id: revision.id,
        articleTranslationId: revision.translationId,
        version,
        kind: revision.kind,
        snapshot: revision.snapshot as unknown as Prisma.InputJsonValue,
        note: revision.note,
        restoredFromId: revision.restoredFromId,
        riskyConfirmed: revision.riskyConfirmed,
        createdById: revision.createdBy,
        createdAt: revision.createdAt,
        checklistAnswers: { create: revision.checklist.map((answer) => ({ ...answer })) },
      },
      include: REVISION_INCLUDE,
    });
    return toRevision(row);
  }

  async findById(id: string): Promise<ArticleRevision | null> {
    const row = await this.db.articleRevision.findUnique({ where: { id }, include: REVISION_INCLUDE });
    return row ? toRevision(row) : null;
  }

  async listForTranslation(translationId: string): Promise<ArticleRevision[]> {
    const rows = await this.db.articleRevision.findMany({
      where: { articleTranslationId: translationId },
      include: REVISION_INCLUDE,
      orderBy: { version: "desc" },
    });
    return rows.map(toRevision);
  }
}

export class PrismaCorrectionRepository implements CorrectionRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db() {
    return activePrismaClient(this.prisma);
  }

  async add(correction: Correction): Promise<void> {
    await this.db.correction.create({
      data: {
        id: correction.id,
        articleTranslationId: correction.translationId,
        revisionId: correction.revisionId,
        description: correction.description,
        correctedAt: correction.correctedAt,
        createdById: correction.createdBy,
      },
    });
  }

  async findById(id: string): Promise<Correction | null> {
    const row = await this.db.correction.findUnique({ where: { id } });
    return row
      ? {
          id: row.id,
          translationId: row.articleTranslationId,
          revisionId: row.revisionId,
          description: row.description,
          correctedAt: row.correctedAt,
          createdBy: row.createdById,
        }
      : null;
  }

  async updateDescription(id: string, description: string): Promise<void> {
    await this.db.correction.update({ where: { id }, data: { description } });
  }

  listPublished(input: { language: Language; page: number; pageSize: number }) {
    return listPublishedCorrections(this.db, input);
  }

  async listForTranslation(translationId: string): Promise<Correction[]> {
    const rows = await this.db.correction.findMany({ where: { articleTranslationId: translationId }, orderBy: { correctedAt: "desc" } });
    return rows.map((row) => ({
      id: row.id,
      translationId: row.articleTranslationId,
      revisionId: row.revisionId,
      description: row.description,
      correctedAt: row.correctedAt,
      createdBy: row.createdById,
    }));
  }
}


type CorrectionLogRow = { id: string; description: string; correctedAt: Date; translation: { article: { slug: string | null }; publishedRevision: { snapshot: unknown } | null } };

/** Corrections log entries (spec 08 §2.18): only of articles published in the language and not archived. */
async function listPublishedCorrections(
  db: ReturnType<typeof activePrismaClient>,
  input: { language: Language; page: number; pageSize: number },
): Promise<{ items: PublishedCorrectionRow[]; total: number }> {
  const where = { translation: { language: input.language, status: "published" as const, article: { archivedAt: null, slug: { not: null } } } };
  const [rows, total] = await Promise.all([
    db.correction.findMany({
      where,
      select: { id: true, description: true, correctedAt: true, translation: { select: { article: { select: { slug: true } }, publishedRevision: { select: { snapshot: true } } } } },
      orderBy: [{ correctedAt: "desc" }, { id: "desc" }],
      skip: (input.page - 1) * input.pageSize,
      take: input.pageSize,
    }),
    db.correction.count({ where }),
  ]);
  const items = (rows as CorrectionLogRow[]).flatMap((row) => {
    const snapshot = row.translation.publishedRevision?.snapshot as RevisionSnapshot | undefined;
    if (!snapshot || !row.translation.article.slug) return [];
    return [{ id: row.id, description: row.description, correctedAt: row.correctedAt, articleTitle: snapshot.title, articleSlug: row.translation.article.slug }];
  });
  return { items, total };
}

export class PrismaChecklistQuestionRepository implements ChecklistQuestionRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db() {
    return activePrismaClient(this.prisma);
  }

  async list(): Promise<ChecklistQuestion[]> {
    const rows = await this.db.checklistQuestion.findMany({ orderBy: [{ position: "asc" }, { createdAt: "asc" }] });
    return rows.map((row) => ({
      id: row.id,
      textAr: row.textAr,
      textEn: row.textEn,
      riskyAnswer: (row.riskyAnswer as RiskyAnswer) ?? null,
      inBreakingChecklist: row.inBreakingChecklist,
      isActive: row.isActive,
      position: row.position,
    }));
  }

  async replace(questions: readonly ChecklistQuestion[]): Promise<void> {
    const keep = questions.map((question) => question.id);
    await this.db.checklistQuestion.updateMany({ where: { id: { notIn: keep } }, data: { isActive: false } });
    for (const question of questions) {
      const data = {
        textAr: question.textAr,
        textEn: question.textEn,
        riskyAnswer: question.riskyAnswer,
        inBreakingChecklist: question.inBreakingChecklist,
        isActive: question.isActive,
        position: question.position,
      };
      await this.db.checklistQuestion.upsert({ where: { id: question.id }, create: { id: question.id, ...data }, update: data });
    }
  }
}
