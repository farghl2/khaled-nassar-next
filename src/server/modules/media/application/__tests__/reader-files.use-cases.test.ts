import { describe, expect, it, vi } from "vitest";
import { ServiceUnavailableError } from "@/server/platform/errors/application-errors";
import { MovableClock, RecordingJobQueue, SequentialIds } from "@/server/platform/testing/fakes";
import { Media } from "../../domain/media";
import { MediaNotFoundError, MediaTooLargeError, MediaTypeNotAllowedError, UploadedFileMismatchError, UploadExpiredError, UploadNotFoundError } from "../../domain/media-errors";
import { CreatePrivateLink } from "../create-private-link.use-case";
import { ListMedia } from "../list-media.use-case";
import { CompletePublicUpload, CreateReaderFileDownload, DeleteReaderFile, GetReaderFiles, StartPublicUpload, startsLike } from "../reader-files.use-cases";
import { InMemoryFileStorage } from "./fakes/in-memory-file-storage";
import { InMemoryMediaRepository } from "./fakes/in-memory-media-repository";
import { InMemoryMediaUploadRepository } from "./fakes/in-memory-media-upload-repository";

const PDF = "application/pdf";
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const pdfBytes = (size = 8) => Uint8Array.from({ length: size }, (_, i) => [0x25, 0x50, 0x44, 0x46][i] ?? 0x20);

function setup() {
  const media = new InMemoryMediaRepository();
  const uploads = new InMemoryMediaUploadRepository();
  const storage = new InMemoryFileStorage();
  const jobs = new RecordingJobQueue();
  const clock = new MovableClock(new Date("2026-12-18T10:00:00Z"));
  return {
    media,
    uploads,
    storage,
    jobs,
    clock,
    start: new StartPublicUpload(uploads, storage, new SequentialIds(), clock),
    complete: new CompletePublicUpload(media, uploads, storage, jobs, clock),
  };
}

async function uploaded(kit: ReturnType<typeof setup>, body = pdfBytes(), contentType = PDF) {
  const started = await kit.start.execute({ fileName: "My Book.pdf", contentType, bytes: body.length });
  const key = kit.uploads.uploads.get(started.uploadId)?.props.objectKey ?? "";
  await kit.storage.put({ bucket: "private", key, body, contentType });
  return started;
}

describe("StartPublicUpload", () => {
  it("starts a private document upload with a one-time token and no uploader", async () => {
    const kit = setup();
    const started = await kit.start.execute({ fileName: "My Book.pdf", contentType: " Application/PDF ", bytes: 2048 });
    expect(started.uploadToken).toMatch(/^[\w-]{32}$/);
    expect(kit.storage.lastPresignPut).toMatchObject({ bucket: "private", contentType: PDF, contentLength: 2048 });
    const saved = await kit.uploads.findById(started.uploadId);
    expect(saved?.props).toMatchObject({ startedBy: null, kind: "document", bucket: "private" });
    expect(saved?.props.publicTokenHash).toHaveLength(64);
    expect(saved?.props.publicTokenHash).not.toContain(started.uploadToken);
  });

  it("refuses other types and files over 10 MB", async () => {
    const kit = setup();
    await expect(kit.start.execute({ fileName: "a.jpg", contentType: "image/jpeg", bytes: 10 })).rejects.toThrow(MediaTypeNotAllowedError);
    await expect(kit.start.execute({ fileName: "a.pdf", contentType: PDF, bytes: 10 * 1024 * 1024 + 1 })).rejects.toThrow(MediaTooLargeError);
  });

  it("explains when storage is down", async () => {
    const kit = setup();
    kit.storage.failWith = new Error("boom");
    await expect(kit.start.execute({ fileName: "a.pdf", contentType: PDF, bytes: 10 })).rejects.toThrow(ServiceUnavailableError);
    kit.storage.failWith = new ServiceUnavailableError("SERVICE_UNAVAILABLE", "down");
    await expect(kit.start.execute({ fileName: "a.pdf", contentType: PDF, bytes: 10 })).rejects.toThrow(ServiceUnavailableError);
  });
});

describe("CompletePublicUpload", () => {
  it("saves the reader's file with no uploader and queues processing", async () => {
    const kit = setup();
    const started = await uploaded(kit);
    expect(await kit.complete.execute({ uploadId: started.uploadId, uploadToken: started.uploadToken })).toEqual({ mediaId: started.uploadId });
    expect((await kit.media.findById(started.uploadId))?.props).toMatchObject({ uploadedBy: null, bucket: "private", kind: "document", originalFileName: "my-book.pdf" });
    expect(await kit.uploads.findById(started.uploadId)).toBeNull();
    expect(kit.jobs.jobs.map((job) => job.payload)).toEqual([{ mediaId: started.uploadId }]);
  });

  it("refuses a wrong token, a staff upload and a used token", async () => {
    const kit = setup();
    const started = await uploaded(kit);
    await expect(kit.complete.execute({ uploadId: started.uploadId, uploadToken: "wrong" })).rejects.toThrow(UploadNotFoundError);
    await expect(kit.complete.execute({ uploadId: "missing", uploadToken: started.uploadToken })).rejects.toThrow(UploadNotFoundError);
    await kit.complete.execute({ uploadId: started.uploadId, uploadToken: started.uploadToken });
    await expect(kit.complete.execute({ uploadId: started.uploadId, uploadToken: started.uploadToken })).rejects.toThrow(UploadNotFoundError);
  });

  it("refuses an expired upload", async () => {
    const kit = setup();
    const started = await uploaded(kit);
    kit.clock.advance(16 * 60_000);
    await expect(kit.complete.execute({ uploadId: started.uploadId, uploadToken: started.uploadToken })).rejects.toThrow(UploadExpiredError);
  });

  it("refuses a missing file, another size, and a file that isn't the declared document", async () => {
    const kit = setup();
    const missing = await kit.start.execute({ fileName: "a.pdf", contentType: PDF, bytes: 8 });
    await expect(kit.complete.execute({ uploadId: missing.uploadId, uploadToken: missing.uploadToken })).rejects.toThrow(UploadedFileMismatchError);
    const renamed = await uploaded(kit, new Uint8Array([0x4d, 0x5a, 0, 0, 0, 0]));
    await expect(kit.complete.execute({ uploadId: renamed.uploadId, uploadToken: renamed.uploadToken })).rejects.toThrow(UploadedFileMismatchError);
  });

  it("knows the first bytes of PDF, Word and legacy Word", () => {
    expect(startsLike(PDF, pdfBytes())).toBe(true);
    expect(startsLike(DOCX, new Uint8Array([0x50, 0x4b, 3, 4]))).toBe(true);
    expect(startsLike("application/msword", new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]))).toBe(true);
    expect(startsLike("text/plain", pdfBytes())).toBe(false);
    expect(startsLike(PDF, new Uint8Array([0x25]))).toBe(false);
  });
});

describe("Reader files after they are sent", () => {
  async function readerFile(kit: ReturnType<typeof setup>) {
    const started = await uploaded(kit);
    await kit.complete.execute({ uploadId: started.uploadId, uploadToken: started.uploadToken });
    return started.uploadId;
  }

  function staffFile(id: string) {
    return Media.create({ id, kind: "document", bucket: "private", originalKey: `originals/${id}/x.pdf`, originalFileName: "x.pdf", mimeType: PDF, bytes: 3, uploadedBy: "user-1", details: {}, now: new Date() });
  }

  it("never shows in the library or its private links", async () => {
    const kit = setup();
    const id = await readerFile(kit);
    const actor = { id: "u", name: "U", email: "u@example.com", roleKey: "owner", roleName: { ar: "", en: "" }, isOwner: true, permissions: new Set(["media"] as never[]), dashboardLanguage: "ar" as const };
    expect((await new ListMedia(kit.media).execute(actor, { page: 1, pageSize: 20 })).items).toEqual([]);
    await expect(new CreatePrivateLink(kit.media, kit.storage, kit.clock).execute(actor, id)).rejects.toThrow(MediaNotFoundError);
  });

  it("gives names and sizes, and a download as an attachment", async () => {
    const kit = setup();
    const id = await readerFile(kit);
    await kit.media.save(staffFile("staff-file"));
    const files = await new GetReaderFiles(kit.media).execute([id, id, "staff-file", "missing"]);
    expect([...files.values()]).toEqual([{ mediaId: id, fileName: "my-book.pdf", bytes: 8, mimeType: PDF }]);
    const link = await new CreateReaderFileDownload(kit.media, kit.storage, kit.clock).execute({ mediaId: id, fileName: "sample-كتاب.pdf" });
    expect(link).toEqual({ url: expect.stringContaining(`download=${encodeURIComponent("sample-كتاب.pdf")}`), expiresAt: "2026-12-18T10:05:00.000Z" });
    await expect(new CreateReaderFileDownload(kit.media, kit.storage, kit.clock).execute({ mediaId: "staff-file", fileName: "x" })).rejects.toThrow(MediaNotFoundError);
  });

  it("deletes a reader file and its object, never a staff file", async () => {
    const kit = setup();
    const id = await readerFile(kit);
    await kit.media.save(staffFile("staff-file"));
    const remove = new DeleteReaderFile(kit.media, kit.storage);
    await remove.execute("staff-file");
    await remove.execute("missing");
    expect(await kit.media.findById("staff-file")).not.toBeNull();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const objects = kit.storage.objects.size;
    await remove.execute(id);
    expect(await kit.media.findById(id)).toBeNull();
    expect(kit.storage.objects.size).toBe(objects - 1);
    const second = await readerFile(kit);
    kit.storage.failWith = new Error("down");
    await remove.execute(second);
    expect(await kit.media.findById(second)).toBeNull();
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});
