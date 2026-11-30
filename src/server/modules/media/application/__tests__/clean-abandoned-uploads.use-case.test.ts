import { describe, expect, it, vi } from "vitest";
import { MovableClock } from "@/server/platform/testing/fakes";
import { MediaUpload } from "../../domain/media-upload";
import { CleanAbandonedUploads } from "../clean-abandoned-uploads.use-case";
import { InMemoryFileStorage } from "./fakes/in-memory-file-storage";
import { InMemoryMediaUploadRepository } from "./fakes/in-memory-media-upload-repository";

function makeUpload(overrides: { id: string; objectKey: string; expiresAt: Date; bucket?: "public" | "private" }): MediaUpload {
  return new MediaUpload({
    id: overrides.id,
    kind: "image",
    bucket: overrides.bucket ?? "public",
    objectKey: overrides.objectKey,
    declaredMimeType: "image/jpeg",
    declaredBytes: 1024,
    expiresAt: overrides.expiresAt,
    startedBy: "user-1",
    createdAt: new Date("2026-11-30T09:00:00.000Z"),
  });
}

describe("CleanAbandonedUploads", () => {
  it("deletes expired uploads and their storage objects while leaving active uploads untouched", async () => {
    const uploads = new InMemoryMediaUploadRepository();
    const storage = new InMemoryFileStorage();
    const clock = new MovableClock(new Date("2026-11-30T10:00:00.000Z"));

    const expiredOne = makeUpload({
      id: "upload-expired-1",
      objectKey: "originals/upload-expired-1/one.jpg",
      expiresAt: new Date("2026-11-30T09:59:59.000Z"),
    });
    const expiredTwo = makeUpload({
      id: "upload-expired-2",
      objectKey: "originals/upload-expired-2/two.pdf",
      bucket: "private",
      expiresAt: new Date("2026-11-30T09:30:00.000Z"),
    });
    const active = makeUpload({
      id: "upload-active",
      objectKey: "originals/upload-active/active.jpg",
      expiresAt: new Date("2026-11-30T10:00:00.000Z"),
    });

    await uploads.save(expiredOne);
    await uploads.save(expiredTwo);
    await uploads.save(active);

    await storage.put({ bucket: "public", key: expiredOne.props.objectKey, body: new Uint8Array([1]), contentType: "image/jpeg" });
    await storage.put({ bucket: "private", key: expiredTwo.props.objectKey, body: new Uint8Array([2]), contentType: "application/pdf" });
    await storage.put({ bucket: "public", key: active.props.objectKey, body: new Uint8Array([3]), contentType: "image/jpeg" });

    const useCase = new CleanAbandonedUploads(uploads, storage, clock);
    const result = await useCase.execute();

    expect(result).toEqual({ deletedUploads: 2 });
    expect(await uploads.findById(expiredOne.id)).toBeNull();
    expect(await uploads.findById(expiredTwo.id)).toBeNull();
    expect(await uploads.findById(active.id)).not.toBeNull();

    expect(await storage.head("public", expiredOne.props.objectKey)).toBeNull();
    expect(await storage.head("private", expiredTwo.props.objectKey)).toBeNull();
    expect(await storage.head("public", active.props.objectKey)).not.toBeNull();
  });

  it("returns zero when there are no expired uploads", async () => {
    const uploads = new InMemoryMediaUploadRepository();
    const storage = new InMemoryFileStorage();
    const clock = new MovableClock(new Date("2026-11-30T10:00:00.000Z"));

    const active = makeUpload({
      id: "upload-active",
      objectKey: "originals/upload-active/active.jpg",
      expiresAt: new Date("2026-11-30T10:15:00.000Z"),
    });
    await uploads.save(active);

    const useCase = new CleanAbandonedUploads(uploads, storage, clock);
    const result = await useCase.execute();

    expect(result).toEqual({ deletedUploads: 0 });
    expect(await uploads.findById(active.id)).not.toBeNull();
  });

  it("still deletes the upload row when storage delete fails (best-effort)", async () => {
    const uploads = new InMemoryMediaUploadRepository();
    const storage = new InMemoryFileStorage();
    const clock = new MovableClock(new Date("2026-11-30T10:00:00.000Z"));

    const expired = makeUpload({
      id: "upload-expired",
      objectKey: "originals/upload-expired/file.jpg",
      expiresAt: new Date("2026-11-30T09:45:00.000Z"),
    });
    await uploads.save(expired);
    storage.failWith = new Error("R2 transient failure");
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const useCase = new CleanAbandonedUploads(uploads, storage, clock);
    const result = await useCase.execute();

    expect(result).toEqual({ deletedUploads: 1 });
    expect(await uploads.findById(expired.id)).toBeNull();
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });
});
