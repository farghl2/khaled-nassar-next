import { describe, expect, it } from "vitest";
import { Media, type MediaProps } from "../../domain/media";
import { MediaNotFoundError, MediaNotReadyError, MediaTypeNotAllowedError } from "../../domain/media-errors";
import { AssertMediaUsable } from "../assert-media-usable.use-case";
import { InMemoryMediaRepository } from "./fakes/in-memory-media-repository";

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

describe("AssertMediaUsable", () => {
  it("throws MediaNotFoundError when missing", async () => {
    const repo = new InMemoryMediaRepository();
    const useCase = new AssertMediaUsable(repo);

    await expect(
      useCase.execute({ mediaId: "00000000-0000-7000-8000-000000000099", kind: "image" }),
    ).rejects.toBeInstanceOf(MediaNotFoundError);
  });

  it("throws MediaTypeNotAllowedError when kind does not match", async () => {
    const repo = new InMemoryMediaRepository();
    const media = makeMedia({ kind: "audio", mimeType: "audio/mpeg", credit: null });
    await repo.save(media);
    const useCase = new AssertMediaUsable(repo);

    await expect(useCase.execute({ mediaId: media.id, kind: "image" })).rejects.toBeInstanceOf(MediaTypeNotAllowedError);
  });

  it("throws MediaNotReadyError when status is not ready", async () => {
    const repo = new InMemoryMediaRepository();
    const media = makeMedia({ status: "processing" });
    await repo.save(media);
    const useCase = new AssertMediaUsable(repo);

    await expect(useCase.execute({ mediaId: media.id, kind: "image" })).rejects.toBeInstanceOf(MediaNotReadyError);
  });

  it("warns when featured_image is narrower than 1200 px and returns empty warnings otherwise", async () => {
    const repo = new InMemoryMediaRepository();
    const narrow = makeMedia({ id: "00000000-0000-7000-8000-000000000001", width: 800 });
    const wide = makeMedia({ id: "00000000-0000-7000-8000-000000000002", width: 1200 });
    await repo.save(narrow);
    await repo.save(wide);

    const useCase = new AssertMediaUsable(repo);

    expect(await useCase.execute({ mediaId: narrow.id, kind: "image", use: "featured_image" })).toEqual({
      warnings: ["FEATURED_IMAGE_TOO_NARROW"],
    });
    expect(await useCase.execute({ mediaId: wide.id, kind: "image", use: "featured_image" })).toEqual({
      warnings: [],
    });
    expect(await useCase.execute({ mediaId: narrow.id, kind: "image", use: "body" })).toEqual({
      warnings: [],
    });
  });

  it("warns for settings images that are too small (spec 08 §4)", async () => {
    const repo = new InMemoryMediaRepository();
    const small = makeMedia({ id: "00000000-0000-7000-8000-000000000031", width: 600, height: 300 });
    await repo.save(small);
    const useCase = new AssertMediaUsable(repo);
    const check = (use: string) => useCase.execute({ mediaId: small.props.id, kind: "image", use });
    expect((await check("logo")).warnings).toEqual(["IMAGE_UNDER_400PX"]);
    expect((await check("share_image")).warnings).toEqual(["SHARE_IMAGE_TOO_SMALL"]);
    expect((await check("featured_image")).warnings).toEqual(["FEATURED_IMAGE_TOO_NARROW"]);
  });
});
