import "dotenv/config";
import { AsyncLocalStorage } from "node:async_hooks";
import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SystemClock } from "@/server/platform/clock/system-clock";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { PrismaTransactionRunner } from "@/server/platform/database/prisma-transaction-runner";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { AfterResponseJobQueue } from "@/server/platform/job-queue/after-response-job-queue";
import type { Actor } from "@/server/platform/permissions/actor";
import { CompleteUpload } from "../../application/complete-upload.use-case";
import { PROCESS_MEDIA_JOB } from "../../application/media-jobs";
import { ProcessMedia } from "../../application/process-media.use-case";
import { StartUpload } from "../../application/start-upload.use-case";
import { InMemoryFileStorage } from "../../application/__tests__/fakes/in-memory-file-storage";
import { MusicMetadataAudioReader } from "../music-metadata-audio-reader";
import { PdfLibDocumentInspector } from "../pdf-lib-document-inspector";
import { PrismaMediaRepository } from "../prisma-media-repository";
import { PrismaMediaUploadRepository } from "../prisma-media-upload-repository";
import { SharpImageInspector } from "../sharp-image-inspector";

/**
 * The Vercel path end to end (ADR 008 amendment): start upload → file lands in storage → complete →
 * processing runs "after the response" → ready. Real database, real sharp / music-metadata / pdf-lib;
 * only R2 is replaced by in-memory storage. Needs the local PostgreSQL.
 */
describe("media without a worker (PostgreSQL)", () => {
  const prisma = createPrismaClient(process.env.DATABASE_URL ?? "");
  const ids = new UuidV7Generator();
  const clock = new SystemClock();
  const storage = new InMemoryFileStorage();
  const media = new PrismaMediaRepository(prisma);
  const uploads = new PrismaMediaUploadRepository(prisma);
  const pending: (() => Promise<void>)[] = [];
  const processMedia = new ProcessMedia(media, storage, new SharpImageInspector(), new MusicMetadataAudioReader(), new PdfLibDocumentInspector(), clock);
  const queue = new AfterResponseJobQueue(
    { [PROCESS_MEDIA_JOB]: (payload, info) => processMedia.execute({ mediaId: String(payload.mediaId), ...info }) },
    // Like Next.js after(): the job keeps the context it was queued from (here, inside the upload's transaction).
    (work) => void pending.push(AsyncLocalStorage.bind(work)),
    async () => {},
  );
  const start = new StartUpload(uploads, storage, ids, clock);
  const complete = new CompleteUpload(media, uploads, storage, queue, new PrismaTransactionRunner(prisma), clock, "https://media.example");
  let actor: Actor;

  beforeAll(async () => {
    // A staff member to own the uploads. Roles come from `pnpm db:deploy` (run before integration tests).
    const role = await prisma.role.findUniqueOrThrow({ where: { key: "writer" } });
    const id = ids.newId();
    await prisma.appUser.create({ data: { id, name: "Media tester", email: `media-${id}@example.com`, passwordHash: "x", roleId: role.id } });
    actor = { id, name: "Media tester", email: "", roleKey: "writer", roleName: { ar: "", en: "" }, isOwner: false, permissions: new Set(["media"]), dashboardLanguage: "ar" };
  });
  afterAll(() => prisma.$disconnect());

  async function upload(kind: "image" | "audio" | "document", fileName: string, contentType: string, bytes: Uint8Array, details = {}) {
    const started = await start.execute(actor, { kind, private: false, fileName, contentType, bytes: bytes.byteLength });
    const { bucket, key } = storage.lastPresignPut!;
    await storage.put({ bucket, key, body: bytes, contentType });
    const created = await complete.execute(actor, started.uploadId, details);
    expect(created.status).toBe("processing");
    while (pending.length) await pending.shift()!();
    return (await media.findById(created.id))!;
  }

  it("measures an image and strips nothing it shouldn't", async () => {
    const png = new Uint8Array(await sharp({ create: { width: 40, height: 30, channels: 3, background: "#0e6b5c" } }).png().toBuffer());
    const saved = await upload("image", "photo.png", "image/png", png, { credit: "Khaled Nassar" });
    expect(saved.props).toMatchObject({ status: "ready", width: 40, height: 30 });
  });

  it("keeps the recording as uploaded and reads its duration", async () => {
    const seconds = 3;
    const wav = Buffer.alloc(44 + seconds * 16_000);
    wav.write("RIFF", 0); wav.writeUInt32LE(36 + seconds * 16_000, 4); wav.write("WAVE", 8); wav.write("fmt ", 12);
    wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(8_000, 24);
    wav.writeUInt32LE(16_000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(seconds * 16_000, 40);

    const saved = await upload("audio", "voice-note.wav", "audio/wav", new Uint8Array(wav));
    expect(saved.props).toMatchObject({ status: "ready", durationSeconds: 3, processedKey: null, peaksKey: null });
  });

  it("counts the pages of a PDF", async () => {
    const document = await PDFDocument.create();
    document.addPage();
    document.addPage();
    const saved = await upload("document", "report.pdf", "application/pdf", await document.save());
    expect(saved.props).toMatchObject({ status: "ready", pages: 2, processedKey: null });
  });

  it("refuses a file that only pretends to be an image, and deletes it", async () => {
    const fake = new TextEncoder().encode("<html><script>alert(1)</script></html>");
    const saved = await upload("image", "photo.jpg", "image/jpeg", fake, { credit: "Unknown" });
    expect(saved.props.status).toBe("failed");
    expect(await storage.head("public", saved.props.originalKey)).toBeNull();
  });
});
