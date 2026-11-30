import { describe, expect, it } from "vitest";
import type { Actor } from "@/server/platform/permissions/actor";
import { PermissionDeniedError, ServiceUnavailableError } from "@/server/platform/errors/application-errors";
import { MovableClock, SequentialIds } from "@/server/platform/testing/fakes";
import { MediaTooLargeError, MediaTypeNotAllowedError } from "../../domain/media-errors";
import { StartUpload } from "../start-upload.use-case";
import { InMemoryFileStorage } from "./fakes/in-memory-file-storage";
import { InMemoryMediaUploadRepository } from "./fakes/in-memory-media-upload-repository";

function makeActor(permissions: string[] = ["media"]): Actor {
  return {
    id: "user-1",
    name: "Khaled",
    email: "khaled@example.com",
    roleKey: "editor",
    roleName: { ar: "محرر", en: "Editor" },
    isOwner: false,
    permissions: new Set(permissions as never[]),
    dashboardLanguage: "ar",
  };
}

function setup() {
  const uploads = new InMemoryMediaUploadRepository();
  const storage = new InMemoryFileStorage();
  const ids = new SequentialIds();
  const clock = new MovableClock(new Date("2026-11-30T10:00:00.000Z"));
  const useCase = new StartUpload(uploads, storage, ids, clock);
  return { uploads, storage, ids, clock, useCase };
}

describe("StartUpload", () => {
  it("requires media permission", async () => {
    const { useCase } = setup();
    await expect(
      useCase.execute(makeActor(["draft"]), {
        kind: "image",
        private: false,
        fileName: "photo.jpg",
        contentType: "image/jpeg",
        bytes: 1024,
      }),
    ).rejects.toThrow(PermissionDeniedError);
  });

  it("saves upload and returns presigned URL with fixed type and length", async () => {
    const { useCase, uploads, storage } = setup();
    const res = await useCase.execute(makeActor(), {
      kind: "image",
      private: false,
      fileName: "Kuwait City Photo.jpg",
      contentType: "image/jpeg",
      bytes: 2048,
    });

    expect(res.uploadId).toBe("00000000-0000-7000-8000-000000000001");
    expect(res.headers).toEqual({
      "Content-Type": "image/jpeg",
      "Content-Length": "2048",
    });
    expect(res.expiresAt).toBe("2026-11-30T10:15:00.000Z");
    expect(res.uploadUrl).toContain("public/originals/00000000-0000-7000-8000-000000000001/kuwait-city-photo.jpg");
    expect(storage.lastPresignPut).toEqual({
      bucket: "public",
      key: "originals/00000000-0000-7000-8000-000000000001/kuwait-city-photo.jpg",
      contentType: "image/jpeg",
      contentLength: 2048,
      expiresInSeconds: 900,
    });

    const saved = await uploads.findById(res.uploadId);
    expect(saved).not.toBeNull();
    expect(saved?.props.bucket).toBe("public");
    expect(saved?.props.startedBy).toBe("user-1");
  });

  it("rejects disallowed mime types", async () => {
    const { useCase, uploads } = setup();
    await expect(
      useCase.execute(makeActor(), {
        kind: "image",
        private: false,
        fileName: "vector.svg",
        contentType: "image/svg+xml",
        bytes: 512,
      }),
    ).rejects.toThrow(MediaTypeNotAllowedError);
    expect(uploads.uploads.size).toBe(0);
  });

  it("rejects files exceeding size limit", async () => {
    const { useCase, uploads } = setup();
    await expect(
      useCase.execute(makeActor(), {
        kind: "image",
        private: false,
        fileName: "huge.jpg",
        contentType: "image/jpeg",
        bytes: 15 * 1024 * 1024 + 1,
      }),
    ).rejects.toThrow(MediaTooLargeError);
    expect(uploads.uploads.size).toBe(0);
  });

  it("picks the private bucket when private flag is true", async () => {
    const { useCase, uploads, storage } = setup();
    const res = await useCase.execute(makeActor(), {
      kind: "document",
      private: true,
      fileName: "sample.docx",
      contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      bytes: 4096,
    });

    const saved = await uploads.findById(res.uploadId);
    expect(saved?.props.bucket).toBe("private");
    expect(storage.lastPresignPut?.bucket).toBe("private");
  });

  it("throws ServiceUnavailableError when storage is down", async () => {
    const { useCase, uploads, storage } = setup();
    storage.failWith = new ServiceUnavailableError("SERVICE_UNAVAILABLE", "R2 down");

    await expect(
      useCase.execute(makeActor(), {
        kind: "image",
        private: false,
        fileName: "photo.jpg",
        contentType: "image/jpeg",
        bytes: 1024,
      }),
    ).rejects.toThrow(ServiceUnavailableError);
    expect(uploads.uploads.size).toBe(0);
  });
});
