import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { activePrismaClient } from "@/server/platform/database/prisma-transaction-runner";
import type { Media as MediaRow } from "@/server/platform/database/generated/client";
import { Media } from "../domain/media";
import type { MediaUsageRef } from "../domain/media-errors";
import type { MediaListFilter, MediaRepository } from "../application/ports/media-repository.port";

function toDomain(row: MediaRow): Media {
  return new Media({
    id: row.id,
    kind: row.kind,
    bucket: row.bucket,
    status: row.status,
    originalKey: row.originalKey,
    processedKey: row.processedKey,
    peaksKey: row.peaksKey,
    originalFileName: row.originalFileName,
    mimeType: row.mimeType,
    bytes: Number(row.bytes),
    checksumSha256: row.checksumSha256,
    width: row.width,
    height: row.height,
    dominantColor: row.dominantColor,
    durationSeconds: row.durationSeconds,
    pages: row.pages,
    altAr: row.altAr,
    altEn: row.altEn,
    captionAr: row.captionAr,
    captionEn: row.captionEn,
    credit: row.credit,
    sourceUrl: row.sourceUrl,
    license: row.license,
    processingError: row.processingError,
    uploadedBy: row.uploadedBy,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

export class PrismaMediaRepository implements MediaRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async save(media: Media): Promise<void> {
    const p = media.props;
    const data = {
      kind: p.kind,
      bucket: p.bucket,
      status: p.status,
      originalKey: p.originalKey,
      processedKey: p.processedKey,
      peaksKey: p.peaksKey,
      originalFileName: p.originalFileName,
      mimeType: p.mimeType,
      bytes: BigInt(p.bytes),
      checksumSha256: p.checksumSha256,
      width: p.width,
      height: p.height,
      dominantColor: p.dominantColor,
      durationSeconds: p.durationSeconds,
      pages: p.pages,
      altAr: p.altAr,
      altEn: p.altEn,
      captionAr: p.captionAr,
      captionEn: p.captionEn,
      credit: p.credit,
      sourceUrl: p.sourceUrl,
      license: p.license,
      processingError: p.processingError,
      uploadedBy: p.uploadedBy,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    };

    await activePrismaClient(this.prisma).media.upsert({
      where: { id: p.id },
      create: { id: p.id, ...data },
      update: data,
    });
  }

  async findById(id: string): Promise<Media | null> {
    const row = await activePrismaClient(this.prisma).media.findUnique({ where: { id } });
    return row ? toDomain(row) : null;
  }

  async findProcessingUpdatedBefore(cutoff: Date): Promise<Media[]> {
    const rows = await activePrismaClient(this.prisma).media.findMany({ where: { status: "processing", updatedAt: { lt: cutoff } }, take: 500 });
    return rows.map(toDomain);
  }

  async list(filter: MediaListFilter): Promise<{ items: Media[]; total: number; usageCounts: Map<string, number> }> {
    const q = filter.q?.trim();
    const where = {
      // Files readers sent with a public form never show in the library (spec 10 §2.1).
      uploadedBy: { not: null },
      ...(filter.kind ? { kind: filter.kind } : {}),
      ...(filter.status ? { status: filter.status } : {}),
      ...(q
        ? {
            OR: [
              { originalFileName: { contains: q, mode: "insensitive" as const } },
              { altAr: { contains: q, mode: "insensitive" as const } },
              { altEn: { contains: q, mode: "insensitive" as const } },
              { captionAr: { contains: q, mode: "insensitive" as const } },
              { captionEn: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const pageSize = Math.min(Math.max(1, filter.pageSize), 50);
    const skip = (Math.max(1, filter.page) - 1) * pageSize;

    const [rows, total] = await Promise.all([
      this.prisma.media.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: pageSize,
        include: { _count: { select: { usages: true } } },
      }),
      this.prisma.media.count({ where }),
    ]);

    const usageCounts = new Map<string, number>();
    for (const row of rows) usageCounts.set(row.id, row._count.usages);

    return { items: rows.map(toDomain), total, usageCounts };
  }

  async delete(id: string): Promise<void> {
    await activePrismaClient(this.prisma).media.delete({ where: { id } });
  }

  async usageOf(mediaId: string): Promise<MediaUsageRef[]> {
    const rows = await this.prisma.mediaUsage.findMany({
      where: { mediaId },
      orderBy: [{ ownerType: "asc" }, { createdAt: "desc" }],
    });
    return rows.map((r) => ({ ownerType: r.ownerType, ownerId: r.ownerId, role: r.role }));
  }

  async countUsage(mediaId: string): Promise<number> {
    return this.prisma.mediaUsage.count({ where: { mediaId } });
  }

  async replaceUsage(ownerType: string, ownerId: string, role: string, mediaIds: readonly string[]): Promise<void> {
    const uniqueIds = [...new Set(mediaIds)];
    await this.prisma.$transaction(async (tx) => {
      await tx.mediaUsage.deleteMany({ where: { ownerType, ownerId, role } });
      if (uniqueIds.length > 0) {
        await tx.mediaUsage.createMany({
          data: uniqueIds.map((mediaId) => ({ mediaId, ownerType, ownerId, role })),
        });
      }
    });
  }

  async listUsedPublicImages(): Promise<Media[]> {
    const rows = await this.prisma.media.findMany({
      where: { kind: "image", bucket: "public", status: "ready", usages: { some: {} } },
      orderBy: { createdAt: "desc" },
      take: 1000,
    });
    return rows.map(toDomain);
  }
}
