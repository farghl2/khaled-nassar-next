import { describe, expect, it, vi } from "vitest";
import { PermissionDeniedError } from "@/server/platform/errors/application-errors";
import type { Actor } from "@/server/platform/permissions/actor";
import { Media, type MediaProps } from "../../domain/media";
import { MediaInUseError, MediaNotFoundError } from "../../domain/media-errors";
import { documentPreviewKey, peaksKey, processedAudioKey } from "../../domain/object-keys";
import { DeleteMedia } from "../delete-media.use-case";
import { InMemoryFileStorage } from "./fakes/in-memory-file-storage";
import { InMemoryMediaRepository } from "./fakes/in-memory-media-repository";

function makeActor(permissions: string[] = ["delete"]): Actor {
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

function makeMedia(overrides: Partial<MediaProps> = {}): Media {
  const id = overrides.id ?? "00000000-0000-7000-8000-000000000001";
  const now = new Date("2026-11-30T10:00:00.000Z");
  return new Media({
    id,
    kind: "image",
    bucket: "public",
    status: "ready",
    originalKey: `originals/${id}/photo.jpg`,
    processedKey: null,
    peaksKey: null,
    originalFileName: "photo.jpg",
    mimeType: "image/jpeg",
    bytes: 1024,
    checksumSha256: null,
    width: 1600,
    height: 900,
    dominantColor: "#112233",
    durationSeconds: null,
    pages: null,
    altAr: null,
    altEn: null,
    captionAr: null,
    captionEn: null,
    credit: "Reuters",
    sourceUrl: null,
    license: null,
    processingError: null,
    uploadedBy: "user-1",
    createdAt: now,
    updatedAt: now,
    ...overrides,
  });
}

describe("DeleteMedia", () => {
  it("requires delete permission", async () => {
    const repo = new InMemoryMediaRepository();
    const storage = new InMemoryFileStorage();
    const useCase = new DeleteMedia(repo, storage);

    await expect(useCase.execute(makeActor(["media"]), "00000000-0000-7000-8000-000000000001")).rejects.toBeInstanceOf(
      PermissionDeniedError,
    );
  });

  it("throws MediaNotFoundError when media does not exist", async () => {
    const repo = new InMemoryMediaRepository();
    const storage = new InMemoryFileStorage();
    const useCase = new DeleteMedia(repo, storage);

    await expect(useCase.execute(makeActor(), "00000000-0000-7000-8000-000000000099")).rejects.toBeInstanceOf(
      MediaNotFoundError,
    );
  });

  it("throws MediaInUseError with usages and deletes nothing when media is in use", async () => {
    const repo = new InMemoryMediaRepository();
    const storage = new InMemoryFileStorage();
    const media = makeMedia();
    await repo.save(media);
    await storage.put({ bucket: "public", key: media.props.originalKey, body: new Uint8Array(4), contentType: "image/jpeg" });
    await repo.replaceUsage("article", "art-1", "featured_image", [media.id]);

    const useCase = new DeleteMedia(repo, storage);

    let caught: unknown;
    try {
      await useCase.execute(makeActor(), media.id);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(MediaInUseError);
    expect((caught as MediaInUseError).usages).toHaveLength(1);
    expect((caught as MediaInUseError).usages[0]).toMatchObject({ ownerType: "article", ownerId: "art-1", role: "featured_image" });
    expect(await repo.findById(media.id)).not.toBeNull();
    expect(storage.objects.size).toBe(1);
  });

  it("deletes DB row and all derived storage objects for audio and document media", async () => {
    const repo = new InMemoryMediaRepository();
    const storage = new InMemoryFileStorage();

    const audio = makeMedia({
      id: "00000000-0000-7000-8000-000000000010",
      kind: "audio",
      originalKey: "originals/00000000-0000-7000-8000-000000000010/clip.wav",
      processedKey: processedAudioKey("00000000-0000-7000-8000-000000000010"),
      peaksKey: peaksKey("00000000-0000-7000-8000-000000000010"),
      credit: null,
    });
    const doc = makeMedia({
      id: "00000000-0000-7000-8000-000000000020",
      kind: "document",
      originalKey: "originals/00000000-0000-7000-8000-000000000020/report.pdf",
      processedKey: documentPreviewKey("00000000-0000-7000-8000-000000000020"),
      credit: null,
    });

    await repo.save(audio);
    await repo.save(doc);
    await storage.put({ bucket: "public", key: audio.props.originalKey, body: new Uint8Array(1), contentType: "audio/wav" });
    await storage.put({ bucket: "public", key: processedAudioKey(audio.id), body: new Uint8Array(1), contentType: "audio/mpeg" });
    await storage.put({ bucket: "public", key: peaksKey(audio.id), body: new Uint8Array(1), contentType: "application/json" });
    await storage.put({ bucket: "public", key: doc.props.originalKey, body: new Uint8Array(1), contentType: "application/pdf" });
    await storage.put({ bucket: "public", key: documentPreviewKey(doc.id), body: new Uint8Array(1), contentType: "image/webp" });

    const useCase = new DeleteMedia(repo, storage);
    await useCase.execute(makeActor(), audio.id);
    await useCase.execute(makeActor(), doc.id);

    expect(await repo.findById(audio.id)).toBeNull();
    expect(await repo.findById(doc.id)).toBeNull();
    expect(storage.objects.size).toBe(0);
  });

  it("swallows storage delete errors and still succeeds after deleting the DB row", async () => {
    const repo = new InMemoryMediaRepository();
    const storage = new InMemoryFileStorage();
    const media = makeMedia();
    await repo.save(media);
    storage.failWith = new Error("R2 transient error");
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const useCase = new DeleteMedia(repo, storage);
    await expect(useCase.execute(makeActor(), media.id)).resolves.toBeUndefined();

    expect(await repo.findById(media.id)).toBeNull();
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });
});
