import { describe, expect, it } from "vitest";
import { PermissionDeniedError } from "@/server/platform/errors/application-errors";
import type { Actor } from "@/server/platform/permissions/actor";
import { MovableClock } from "@/server/platform/testing/fakes";
import { Media, type MediaProps } from "../../domain/media";
import { CreditRequiredError, MediaNotFoundError } from "../../domain/media-errors";
import { UpdateMediaDetails } from "../update-media-details.use-case";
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
  const createdAt = new Date("2026-11-30T10:00:00.000Z");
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
    altAr: "وصف قديم",
    altEn: "Old alt",
    captionAr: null,
    captionEn: null,
    credit: "Reuters",
    sourceUrl: null,
    license: null,
    processingError: null,
    uploadedBy: "user-1",
    createdAt,
    updatedAt: createdAt,
    ...overrides,
  });
}

describe("UpdateMediaDetails", () => {
  it("requires media permission", async () => {
    const repo = new InMemoryMediaRepository();
    const useCase = new UpdateMediaDetails(repo, new MovableClock(new Date("2026-11-30T11:00:00.000Z")));

    await expect(
      useCase.execute(makeActor(["draft"]), "00000000-0000-7000-8000-000000000001", { altEn: "New" }),
    ).rejects.toBeInstanceOf(PermissionDeniedError);
  });

  it("throws MediaNotFoundError when media does not exist", async () => {
    const repo = new InMemoryMediaRepository();
    const useCase = new UpdateMediaDetails(repo, new MovableClock(new Date("2026-11-30T11:00:00.000Z")));

    await expect(
      useCase.execute(makeActor(), "00000000-0000-7000-8000-000000000099", { altEn: "New" }),
    ).rejects.toBeInstanceOf(MediaNotFoundError);
  });

  it("updates changed fields, trims and nulls empty strings, and keeps existing fields", async () => {
    const repo = new InMemoryMediaRepository();
    const media = makeMedia();
    await repo.save(media);

    const clock = new MovableClock(new Date("2026-11-30T11:30:00.000Z"));
    const useCase = new UpdateMediaDetails(repo, clock);

    const updated = await useCase.execute(makeActor(), media.id, {
      altEn: "  New skyline  ",
      altAr: "   ",
      captionEn: "Kuwait City",
    });

    expect(updated.altEn).toBe("New skyline");
    expect(updated.altAr).toBeNull();
    expect(updated.captionEn).toBe("Kuwait City");
    expect(updated.credit).toBe("Reuters");
    expect(updated.updatedAt).toBe("2026-11-30T11:30:00.000Z");
  });

  it("rejects clearing credit on a public image", async () => {
    const repo = new InMemoryMediaRepository();
    const media = makeMedia();
    await repo.save(media);

    const useCase = new UpdateMediaDetails(repo, new MovableClock(new Date("2026-11-30T11:30:00.000Z")));

    await expect(useCase.execute(makeActor(), media.id, { credit: "   " })).rejects.toBeInstanceOf(CreditRequiredError);
    expect((await repo.findById(media.id))?.props.credit).toBe("Reuters");
  });
});
