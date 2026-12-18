import { describe, expect, it } from "vitest";
import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { ForbiddenError, PermissionDeniedError } from "@/server/platform/errors/application-errors";
import type { Actor } from "@/server/platform/permissions/actor";
import { MovableClock, PassThroughTransactionRunner, RecordingJobQueue } from "@/server/platform/testing/fakes";
import {
  CreditRequiredError,
  UploadedFileMismatchError,
  UploadExpiredError,
  UploadNotFoundError,
} from "../../domain/media-errors";
import { MediaUpload } from "../../domain/media-upload";
import { CompleteUpload } from "../complete-upload.use-case";
import { InMemoryFileStorage } from "./fakes/in-memory-file-storage";
import { InMemoryMediaRepository } from "./fakes/in-memory-media-repository";
import { InMemoryMediaUploadRepository } from "./fakes/in-memory-media-upload-repository";

function makeActor(overrides: Partial<Actor> = {}): Actor {
  return {
    id: "user-1",
    name: "Khaled",
    email: "khaled@example.com",
    roleKey: "editor",
    roleName: { ar: "محرر", en: "Editor" },
    isOwner: false,
    permissions: new Set(["media"] as never[]),
    dashboardLanguage: "ar",
    ...overrides,
  };
}

function setup(txRunner?: TransactionRunner) {
  const mediaRepo = new InMemoryMediaRepository();
  const uploadRepo = new InMemoryMediaUploadRepository();
  const storage = new InMemoryFileStorage();
  const jobs = new RecordingJobQueue();
  const clock = new MovableClock(new Date("2026-11-30T10:05:00.000Z"));
  const tx = txRunner ?? new PassThroughTransactionRunner();
  const useCase = new CompleteUpload(mediaRepo, uploadRepo, storage, jobs, tx, clock);
  return { mediaRepo, uploadRepo, storage, jobs, clock, useCase };
}

async function seedUpload(
  uploadRepo: InMemoryMediaUploadRepository,
  storage: InMemoryFileStorage,
  overrides: Partial<{
    id: string;
    kind: "image" | "audio" | "document";
    bucket: "public" | "private";
    startedBy: string;
    declaredBytes: number;
    declaredMimeType: string;
    actualBytes: number;
    actualMimeType: string;
    putObject: boolean;
  }> = {},
) {
  const id = overrides.id ?? "00000000-0000-7000-8000-000000000001";
  const bucket = overrides.bucket ?? "public";
  const key = `originals/${id}/photo.jpg`;
  const declaredMimeType = overrides.declaredMimeType ?? "image/jpeg";
  const declaredBytes = overrides.declaredBytes ?? 4;

  const upload = MediaUpload.start({
    id,
    kind: overrides.kind ?? "image",
    bucket,
    objectKey: key,
    declaredMimeType,
    declaredBytes,
    startedBy: overrides.startedBy ?? "user-1",
    now: new Date("2026-11-30T10:00:00.000Z"),
  });
  await uploadRepo.save(upload);

  if (overrides.putObject !== false) {
    const actualBytes = overrides.actualBytes ?? declaredBytes;
    await storage.put({
      bucket,
      key,
      body: new Uint8Array(actualBytes),
      contentType: overrides.actualMimeType ?? declaredMimeType,
    });
  }
  return upload;
}

describe("CompleteUpload", () => {
  it("requires media permission", async () => {
    const { useCase } = setup();
    await expect(
      useCase.execute(makeActor({ permissions: new Set(["draft"] as never[]) }), "id-1", { credit: "Reuters" }),
    ).rejects.toThrow(PermissionDeniedError);
  });

  it("creates media with upload id, deletes upload, and enqueues process-media", async () => {
    const { useCase, mediaRepo, uploadRepo, storage, jobs } = setup();
    const upload = await seedUpload(uploadRepo, storage);

    const result = await useCase.execute(makeActor(), upload.id, {
      altEn: "  Kuwait skyline  ",
      credit: "  Reuters ",
    });

    expect(result.id).toBe(upload.id);
    expect(result.status).toBe("processing");
    expect(result.altEn).toBe("Kuwait skyline");
    expect(result.credit).toBe("Reuters");
    expect(result.urls.original).toBe(`/originals/${upload.id}/photo.jpg`);

    const savedMedia = await mediaRepo.findById(upload.id);
    expect(savedMedia).not.toBeNull();
    expect(savedMedia?.props.status).toBe("processing");
    expect(await uploadRepo.findById(upload.id)).toBeNull();

    expect(jobs.jobs).toHaveLength(1);
    expect(jobs.jobs[0]?.name).toBe("process-media");
    expect(jobs.jobs[0]?.payload).toEqual({ mediaId: upload.id });
  });

  it("never completes a reader's upload from the library", async () => {
    const { useCase, uploadRepo } = setup();
    const upload = MediaUpload.start({ id: "reader-1", kind: "document", bucket: "private", objectKey: "originals/reader-1/a.pdf", declaredMimeType: "application/pdf", declaredBytes: 4, startedBy: null, publicTokenHash: "ab", now: new Date("2026-11-30T10:00:00.000Z") });
    await uploadRepo.save(upload);
    await expect(useCase.execute(makeActor({ isOwner: true }), upload.id, {})).rejects.toThrow(UploadNotFoundError);
  });

  it("throws UploadNotFoundError when upload does not exist", async () => {
    const { useCase } = setup();
    await expect(useCase.execute(makeActor(), "missing-id", { credit: "Reuters" })).rejects.toThrow(UploadNotFoundError);
  });

  it("throws UploadExpiredError when upload has expired", async () => {
    const { useCase, uploadRepo, storage, clock } = setup();
    const upload = await seedUpload(uploadRepo, storage);
    clock.advance(10 * 60_000); // 10:15 -> exactly 15 min later

    await expect(useCase.execute(makeActor(), upload.id, { credit: "Reuters" })).rejects.toThrow(UploadExpiredError);
  });

  it("rejects completing another user's upload unless super admin", async () => {
    const { useCase, uploadRepo, storage } = setup();
    const upload = await seedUpload(uploadRepo, storage, { startedBy: "user-other" });

    await expect(useCase.execute(makeActor({ id: "user-1", isOwner: false }), upload.id, { credit: "Reuters" })).rejects.toThrow(
      ForbiddenError,
    );

    const result = await useCase.execute(makeActor({ id: "owner-1", isOwner: true }), upload.id, { credit: "Reuters" });
    expect(result.id).toBe(upload.id);
  });

  it("throws UploadedFileMismatchError when object is missing in storage", async () => {
    const { useCase, uploadRepo, storage } = setup();
    const upload = await seedUpload(uploadRepo, storage, { putObject: false });

    await expect(useCase.execute(makeActor(), upload.id, { credit: "Reuters" })).rejects.toThrow(UploadedFileMismatchError);
  });

  it("throws UploadedFileMismatchError on size mismatch", async () => {
    const { useCase, uploadRepo, storage } = setup();
    const upload = await seedUpload(uploadRepo, storage, { declaredBytes: 100, actualBytes: 50 });

    await expect(useCase.execute(makeActor(), upload.id, { credit: "Reuters" })).rejects.toThrow(UploadedFileMismatchError);
  });

  it("throws UploadedFileMismatchError on type mismatch", async () => {
    const { useCase, uploadRepo, storage } = setup();
    const upload = await seedUpload(uploadRepo, storage, {
      declaredMimeType: "image/jpeg",
      actualMimeType: "image/png",
    });

    await expect(useCase.execute(makeActor(), upload.id, { credit: "Reuters" })).rejects.toThrow(UploadedFileMismatchError);
  });

  it("throws CreditRequiredError for public image without credit, but allows private image without credit", async () => {
    const { useCase, uploadRepo, storage } = setup();
    const publicUpload = await seedUpload(uploadRepo, storage, { id: "00000000-0000-7000-8000-000000000010", bucket: "public" });
    await expect(useCase.execute(makeActor(), publicUpload.id, {})).rejects.toThrow(CreditRequiredError);

    const privateUpload = await seedUpload(uploadRepo, storage, { id: "00000000-0000-7000-8000-000000000011", bucket: "private" });
    const result = await useCase.execute(makeActor(), privateUpload.id, {});
    expect(result.bucket).toBe("private");
    expect(result.urls).toEqual({});
  });

  it("rolls back media and upload changes when enqueue fails", async () => {
    const mediaRepo = new InMemoryMediaRepository();
    const uploadRepo = new InMemoryMediaUploadRepository();
    const storage = new InMemoryFileStorage();
    const jobs = new RecordingJobQueue();
    const clock = new MovableClock(new Date("2026-11-30T10:05:00.000Z"));
    const rollbackTx: TransactionRunner = {
      async run<T>(work: () => Promise<T>): Promise<T> {
        const mediaSnapshot = new Map(mediaRepo.items);
        const uploadSnapshot = new Map(uploadRepo.uploads);
        try {
          return await work();
        } catch (error) {
          mediaRepo.items = mediaSnapshot;
          uploadRepo.uploads = uploadSnapshot;
          throw error;
        }
      },
    };
    const useCase = new CompleteUpload(mediaRepo, uploadRepo, storage, jobs, rollbackTx, clock);
    const upload = await seedUpload(uploadRepo, storage);
    jobs.failWith = new Error("pg-boss unavailable");

    await expect(useCase.execute(makeActor(), upload.id, { credit: "Reuters" })).rejects.toThrow("pg-boss unavailable");
    expect(await mediaRepo.findById(upload.id)).toBeNull();
    expect(await uploadRepo.findById(upload.id)).not.toBeNull();
  });
});
