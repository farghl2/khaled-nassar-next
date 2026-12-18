import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { activePrismaClient } from "@/server/platform/database/prisma-transaction-runner";
import type { MediaUpload as MediaUploadRow } from "@/server/platform/database/generated/client";
import { MediaUpload } from "../domain/media-upload";
import type { MediaUploadRepository } from "../application/ports/media-upload-repository.port";

function toDomain(row: MediaUploadRow): MediaUpload {
  return new MediaUpload({
    id: row.id,
    kind: row.kind,
    bucket: row.bucket,
    objectKey: row.objectKey,
    declaredMimeType: row.declaredMimeType,
    declaredBytes: Number(row.declaredBytes),
    expiresAt: row.expiresAt,
    startedBy: row.startedBy,
    publicTokenHash: row.publicTokenHash,
    createdAt: row.createdAt,
  });
}

export class PrismaMediaUploadRepository implements MediaUploadRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async save(upload: MediaUpload): Promise<void> {
    const p = upload.props;
    await activePrismaClient(this.prisma).mediaUpload.upsert({
      where: { id: p.id },
      create: {
        id: p.id,
        kind: p.kind,
        bucket: p.bucket,
        objectKey: p.objectKey,
        declaredMimeType: p.declaredMimeType,
        declaredBytes: BigInt(p.declaredBytes),
        expiresAt: p.expiresAt,
        startedBy: p.startedBy,
        publicTokenHash: p.publicTokenHash ?? null,
        createdAt: p.createdAt,
      },
      update: {
        expiresAt: p.expiresAt,
      },
    });
  }

  async findById(id: string): Promise<MediaUpload | null> {
    const row = await activePrismaClient(this.prisma).mediaUpload.findUnique({ where: { id } });
    return row ? toDomain(row) : null;
  }

  async delete(id: string): Promise<void> {
    await activePrismaClient(this.prisma).mediaUpload.delete({ where: { id } });
  }

  async findExpired(now: Date): Promise<MediaUpload[]> {
    const rows = await this.prisma.mediaUpload.findMany({
      where: { expiresAt: { lt: now } },
    });
    return rows.map(toDomain);
  }
}
