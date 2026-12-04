import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { activePrismaClient } from "@/server/platform/database/prisma-transaction-runner";
import type { TimelineEvent as TimelineEventRow } from "@/server/platform/database/generated/client";
import type { TimelineEventRepository } from "../domain/repositories";
import { TimelineEvent } from "../domain/timeline-event";

const toDay = (date: Date | null) => (date ? date.toISOString().slice(0, 10) : null);
const fromDay = (day: string | null) => (day ? new Date(`${day}T00:00:00Z`) : null);

function toDomain(row: TimelineEventRow): TimelineEvent {
  return new TimelineEvent({
    id: row.id,
    storyFileId: row.storyFileId,
    articleId: row.articleId,
    eventDate: toDay(row.eventDate),
    textAr: row.textAr,
    textEn: row.textEn,
    sourceAr: row.sourceAr,
    sourceEn: row.sourceEn,
    sourceUrl: row.sourceUrl,
    isKey: row.isKey,
    isHidden: row.isHidden,
    position: row.position,
    createdBy: row.createdById,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

/** Timeline events in PostgreSQL (spec 05 §6). Order is applied by the domain's `orderTimeline`. */
export class PrismaTimelineEventRepository implements TimelineEventRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db() {
    return activePrismaClient(this.prisma);
  }

  async findById(id: string): Promise<TimelineEvent | null> {
    const row = await this.db.timelineEvent.findUnique({ where: { id } });
    return row ? toDomain(row) : null;
  }

  async listForFile(storyFileId: string): Promise<TimelineEvent[]> {
    return this.listForFiles([storyFileId]);
  }

  async listForFiles(storyFileIds: readonly string[]): Promise<TimelineEvent[]> {
    if (storyFileIds.length === 0) return [];
    const rows = await this.db.timelineEvent.findMany({ where: { storyFileId: { in: [...storyFileIds] } } });
    return rows.map(toDomain);
  }

  async findLinked(articleId: string): Promise<TimelineEvent[]> {
    const rows = await this.db.timelineEvent.findMany({ where: { articleId } });
    return rows.map(toDomain);
  }

  async save(event: TimelineEvent): Promise<void> {
    const { id, createdAt, createdBy, eventDate, ...data } = event.props;
    const row = { ...data, eventDate: fromDay(eventDate) };
    await this.db.timelineEvent.upsert({ where: { id }, create: { id, createdAt, createdById: createdBy, ...row }, update: row });
  }

  async savePositions(events: readonly TimelineEvent[]): Promise<void> {
    for (const event of events) {
      await this.db.timelineEvent.update({ where: { id: event.props.id }, data: { position: event.props.position, updatedAt: event.props.updatedAt } });
    }
  }

  async delete(id: string): Promise<void> {
    await this.db.timelineEvent.delete({ where: { id } });
  }

  async deleteLinked(articleId: string, storyFileIds: readonly string[]): Promise<void> {
    if (storyFileIds.length === 0) return;
    await this.db.timelineEvent.deleteMany({ where: { articleId, storyFileId: { in: [...storyFileIds] } } });
  }
}
