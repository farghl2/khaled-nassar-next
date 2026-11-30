import { describe, expect, it } from "vitest";
import { ConflictError, PermissionDeniedError } from "@/server/platform/errors/application-errors";
import type { Actor } from "@/server/platform/permissions/actor";
import { MovableClock } from "@/server/platform/testing/fakes";
import { Media, type MediaProps } from "../../domain/media";
import { MediaNotFoundError } from "../../domain/media-errors";
import { CreatePrivateLink } from "../create-private-link.use-case";
import { InMemoryFileStorage } from "./fakes/in-memory-file-storage";
import { InMemoryMediaRepository } from "./fakes/in-memory-media-repository";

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

function makeMedia(overrides: Partial<MediaProps> = {}): Media {
  const id = overrides.id ?? "00000000-0000-7000-8000-000000000001";
  const now = new Date("2026-11-30T10:00:00.000Z");
  return new Media({
    id,
    kind: "document",
    bucket: "private",
    status: "ready",
    originalKey: `originals/${id}/sample.pdf`,
    processedKey: null,
    peaksKey: null,
    originalFileName: "sample.pdf",
    mimeType: "application/pdf",
    bytes: 1024,
    checksumSha256: null,
    width: null,
    height: null,
    dominantColor: null,
    durationSeconds: null,
    pages: null,
    altAr: null,
    altEn: null,
    captionAr: null,
    captionEn: null,
    credit: null,
    sourceUrl: null,
    license: null,
    processingError: null,
    uploadedBy: "user-1",
    createdAt: now,
    updatedAt: now,
    ...overrides,
  });
}

describe("CreatePrivateLink", () => {
  it("requires media permission", async () => {
    const repo = new InMemoryMediaRepository();
    const storage = new InMemoryFileStorage();
    const clock = new MovableClock(new Date("2026-11-30T10:00:00.000Z"));
    const useCase = new CreatePrivateLink(repo, storage, clock);

    await expect(useCase.execute(makeActor(["draft"]), "00000000-0000-7000-8000-000000000001")).rejects.toBeInstanceOf(
      PermissionDeniedError,
    );
  });

  it("throws MediaNotFoundError when media does not exist", async () => {
    const repo = new InMemoryMediaRepository();
    const storage = new InMemoryFileStorage();
    const clock = new MovableClock(new Date("2026-11-30T10:00:00.000Z"));
    const useCase = new CreatePrivateLink(repo, storage, clock);

    await expect(useCase.execute(makeActor(), "00000000-0000-7000-8000-000000000099")).rejects.toBeInstanceOf(
      MediaNotFoundError,
    );
  });

  it("throws ConflictError when media is in the public bucket", async () => {
    const repo = new InMemoryMediaRepository();
    const storage = new InMemoryFileStorage();
    const clock = new MovableClock(new Date("2026-11-30T10:00:00.000Z"));
    const media = makeMedia({ bucket: "public" });
    await repo.save(media);

    const useCase = new CreatePrivateLink(repo, storage, clock);

    await expect(useCase.execute(makeActor(), media.id)).rejects.toBeInstanceOf(ConflictError);
  });

  it("returns a 5-minute presigned GET URL and expiresAt for private files", async () => {
    const repo = new InMemoryMediaRepository();
    const storage = new InMemoryFileStorage();
    const clock = new MovableClock(new Date("2026-11-30T10:00:00.000Z"));
    const media = makeMedia();
    await repo.save(media);

    const useCase = new CreatePrivateLink(repo, storage, clock);
    const result = await useCase.execute(makeActor(), media.id);

    expect(result.url).toBe(`https://storage.test/private/${media.props.originalKey}?get=1&expires=300`);
    expect(result.expiresAt).toBe("2026-11-30T10:05:00.000Z");
  });
});
