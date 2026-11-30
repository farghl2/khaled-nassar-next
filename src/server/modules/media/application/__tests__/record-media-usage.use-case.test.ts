import { describe, expect, it, vi } from "vitest";
import { PassThroughTransactionRunner } from "@/server/platform/testing/fakes";
import { Media, type MediaProps } from "../../domain/media";
import { MediaNotFoundError } from "../../domain/media-errors";
import { RecordMediaUsage } from "../record-media-usage.use-case";
import { InMemoryMediaRepository } from "./fakes/in-memory-media-repository";

function makeMedia(id: string): Media {
  const now = new Date("2026-11-30T10:00:00.000Z");
  const props: MediaProps = {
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
  };
  return new Media(props);
}

describe("RecordMediaUsage", () => {
  it("replaces previous usage rows for the same owner and role inside a transaction", async () => {
    const repo = new InMemoryMediaRepository();
    const tx = new PassThroughTransactionRunner();
    const runSpy = vi.spyOn(tx, "run");

    const m1 = makeMedia("00000000-0000-7000-8000-000000000001");
    const m2 = makeMedia("00000000-0000-7000-8000-000000000002");
    await repo.save(m1);
    await repo.save(m2);

    const useCase = new RecordMediaUsage(repo, tx);
    await useCase.execute({ ownerType: "article", ownerId: "art-1", role: "body", mediaIds: [m1.id] });
    expect(await repo.countUsage(m1.id)).toBe(1);

    await useCase.execute({ ownerType: "article", ownerId: "art-1", role: "body", mediaIds: [m2.id] });
    expect(await repo.countUsage(m1.id)).toBe(0);
    expect(await repo.countUsage(m2.id)).toBe(1);
    expect(runSpy).toHaveBeenCalledTimes(2);
  });

  it("throws MediaNotFoundError when any mediaId does not exist", async () => {
    const repo = new InMemoryMediaRepository();
    const tx = new PassThroughTransactionRunner();
    const m1 = makeMedia("00000000-0000-7000-8000-000000000001");
    await repo.save(m1);

    const useCase = new RecordMediaUsage(repo, tx);

    await expect(
      useCase.execute({
        ownerType: "article",
        ownerId: "art-1",
        role: "body",
        mediaIds: [m1.id, "00000000-0000-7000-8000-000000000099"],
      }),
    ).rejects.toBeInstanceOf(MediaNotFoundError);
    expect(await repo.countUsage(m1.id)).toBe(0);
  });
});
