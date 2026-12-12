import { describe, expect, it } from "vitest";
import { Media, type MediaProps } from "../../domain/media";
import { GetMediaSummaries } from "../get-media-summaries.use-case";
import { ListPublicImageCredits } from "../list-public-image-credits.use-case";
import { InMemoryMediaRepository } from "./fakes/in-memory-media-repository";

const now = new Date("2026-12-03T10:00:00.000Z");
function media(overrides: Partial<MediaProps>): Media {
  return new Media({
    id: "00000000-0000-7000-8000-000000000001",
    kind: "image",
    bucket: "public",
    status: "ready",
    originalKey: "originals/1/photo.jpg",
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
    altAr: "أبراج الكويت",
    altEn: "Kuwait Towers",
    captionAr: null,
    captionEn: "At dusk",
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

describe("GetMediaSummaries (public, for spec 03)", () => {
  it("returns ready public images with URL, size, alt, caption and credit; leaves out the rest", async () => {
    const repo = new InMemoryMediaRepository();
    await repo.save(media({}));
    await repo.save(media({ id: "id-processing", status: "processing" }));
    await repo.save(media({ id: "id-private", bucket: "private" }));
    await repo.save(media({ id: "id-audio", kind: "audio" }));
    await repo.save(media({ id: "id-nosize", width: null, height: null }));

    const result = await new GetMediaSummaries(repo, "https://media.example").execute({
      mediaIds: ["00000000-0000-7000-8000-000000000001", "id-processing", "id-private", "id-audio", "id-missing", "id-nosize"],
    });

    expect([...result.keys()]).toEqual(["00000000-0000-7000-8000-000000000001", "id-nosize"]);
    expect(result.get("00000000-0000-7000-8000-000000000001")).toEqual({
      id: "00000000-0000-7000-8000-000000000001",
      url: "https://media.example/originals/1/photo.jpg",
      width: 1600,
      height: 900,
      altAr: "أبراج الكويت",
      altEn: "Kuwait Towers",
      captionAr: null,
      captionEn: "At dusk",
      credit: "Reuters",
      dominantColor: "#112233",
    });
    expect(result.get("id-nosize")).toMatchObject({ width: 1200, height: 675 });
  });
});

describe("ListPublicImageCredits (spec 08 §2.17)", () => {
  it("lists ready public images that something uses, with their credits", async () => {
    const repo = new InMemoryMediaRepository();
    await repo.save(media({ id: "00000000-0000-7000-8000-000000000001", credit: "Reuters", license: "CC BY 4.0" }));
    await repo.save(media({ id: "00000000-0000-7000-8000-000000000002" }));
    await repo.save(media({ id: "00000000-0000-7000-8000-000000000003", bucket: "private" }));
    await repo.replaceUsage("article", "a1", "featured", ["00000000-0000-7000-8000-000000000001", "00000000-0000-7000-8000-000000000003"]);
    const credits = await new ListPublicImageCredits(repo, "https://media.example.com").execute();
    expect(credits).toEqual([expect.objectContaining({ id: "00000000-0000-7000-8000-000000000001", credit: "Reuters", license: "CC BY 4.0", altEn: "Kuwait Towers" })]);
  });
});
