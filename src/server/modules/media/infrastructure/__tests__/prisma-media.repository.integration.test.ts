import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { Media } from "../../domain/media";
import { MediaUpload } from "../../domain/media-upload";
import { PrismaMediaRepository } from "../prisma-media-repository";
import { PrismaMediaUploadRepository } from "../prisma-media-upload-repository";

describe("PrismaMediaRepository and PrismaMediaUploadRepository (PostgreSQL)", () => {
  const prisma = createPrismaClient(process.env.DATABASE_URL ?? "");
  const ids = new UuidV7Generator();
  const mediaRepo = new PrismaMediaRepository(prisma);
  const uploadRepo = new PrismaMediaUploadRepository(prisma);
  let uploaderId = "";

  beforeAll(async () => {
    const writerRole = await prisma.role.findUnique({ where: { key: "writer" } });
    const roleId =
      writerRole?.id ??
      (
        await prisma.role.create({
          data: { id: ids.newId(), key: `test-writer-${ids.newId().slice(0, 8)}`, nameAr: "كاتب", nameEn: "Writer" },
        })
      ).id;

    uploaderId = ids.newId();
    await prisma.appUser.create({
      data: {
        id: uploaderId,
        name: "Media Uploader",
        email: `media-uploader-${uploaderId}@example.com`,
        passwordHash: "x",
        roleId,
        status: "active",
        mustChangePassword: false,
        twoFactorEnabled: false,
        dashboardLanguage: "ar",
      },
    });
  });

  afterAll(async () => {
    await prisma.mediaUsage.deleteMany({ where: { media: { uploadedBy: uploaderId } } });
    await prisma.media.deleteMany({ where: { uploadedBy: uploaderId } });
    await prisma.mediaUpload.deleteMany({ where: { startedBy: uploaderId } });
    await prisma.appUser.deleteMany({ where: { id: uploaderId } });
    await prisma.$disconnect();
  });

  it("saves, finds, searches with ILIKE/trigram, tracks usage, and blocks delete while used", async () => {
    const now = new Date();
    const mediaId = ids.newId();
    const media = Media.create({
      id: mediaId,
      kind: "image",
      bucket: "public",
      originalKey: `originals/${mediaId}/kuwait-skyline.jpg`,
      originalFileName: "kuwait-skyline.jpg",
      mimeType: "image/jpeg",
      bytes: 4096,
      uploadedBy: uploaderId,
      details: { altAr: "أبراج الكويت", altEn: "Kuwait Towers", credit: "KUNA" },
      now,
    });
    media.markReady({ width: 1600, height: 900, dominantColor: "#0e6b5c" }, now);
    await mediaRepo.save(media);

    const found = await mediaRepo.findById(mediaId);
    expect(found?.props.altAr).toBe("أبراج الكويت");
    expect(found?.props.width).toBe(1600);

    const listed = await mediaRepo.list({ q: "الكويت", page: 1, pageSize: 20 });
    expect(listed.items.some((item) => item.id === mediaId)).toBe(true);

    const ownerId = ids.newId();
    await mediaRepo.replaceUsage("article", ownerId, "featured_image", [mediaId]);
    expect(await mediaRepo.countUsage(mediaId)).toBe(1);
    expect(await mediaRepo.usageOf(mediaId)).toEqual([{ ownerType: "article", ownerId, role: "featured_image" }]);

    // FK RESTRICT refuses deleting used media
    await expect(mediaRepo.delete(mediaId)).rejects.toThrow();

    await mediaRepo.replaceUsage("article", ownerId, "featured_image", []);
    await mediaRepo.delete(mediaId);
    expect(await mediaRepo.findById(mediaId)).toBeNull();
  });

  it("saves, finds, lists expired, and deletes MediaUpload rows", async () => {
    const oldTime = new Date(Date.now() - 20 * 60_000);
    const uploadId = ids.newId();
    const upload = MediaUpload.start({
      id: uploadId,
      kind: "document",
      bucket: "public",
      objectKey: `originals/${uploadId}/report.pdf`,
      declaredMimeType: "application/pdf",
      declaredBytes: 8192,
      startedBy: uploaderId,
      now: oldTime,
    });

    await uploadRepo.save(upload);
    expect((await uploadRepo.findById(uploadId))?.props.declaredBytes).toBe(8192);

    const expired = await uploadRepo.findExpired(new Date());
    expect(expired.some((u) => u.id === uploadId)).toBe(true);

    await uploadRepo.delete(uploadId);
    expect(await uploadRepo.findById(uploadId)).toBeNull();
  });
});
