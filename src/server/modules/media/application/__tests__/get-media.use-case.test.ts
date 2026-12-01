import { describe, expect, it } from "vitest";
import { PermissionDeniedError } from "@/server/platform/errors/application-errors";
import type { Actor } from "@/server/platform/permissions/actor";
import { Media, type MediaProps } from "../../domain/media";
import { MediaNotFoundError } from "../../domain/media-errors";
import { GetMedia } from "../get-media.use-case";
import { ownerLabelKey, type OwnerLabels } from "../ports/owner-labels.port";
import { InMemoryMediaRepository } from "./fakes/in-memory-media-repository";
import { MovableClock } from "@/server/platform/testing/fakes";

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

describe("GetMedia", () => {
  it("requires media permission", async () => {
    const repo = new InMemoryMediaRepository();
    const useCase = new GetMedia(repo);

    await expect(useCase.execute(makeActor(["draft"]), "00000000-0000-7000-8000-000000000001")).rejects.toBeInstanceOf(
      PermissionDeniedError,
    );
  });

  it("throws MediaNotFoundError when media does not exist", async () => {
    const repo = new InMemoryMediaRepository();
    const useCase = new GetMedia(repo);

    await expect(useCase.execute(makeActor(), "00000000-0000-7000-8000-000000000099")).rejects.toBeInstanceOf(
      MediaNotFoundError,
    );
  });

  it("returns media DTO with resolved owner labels for usages", async () => {
    const repo = new InMemoryMediaRepository();
    const media = makeMedia();
    await repo.save(media);
    await repo.replaceUsage("article", "art-1", "featured_image", [media.id]);

    const ownerLabels: OwnerLabels = {
      async resolve(items) {
        const map = new Map<string, { title?: string; href?: string }>();
        for (const item of items) {
          if (item.ownerType === "article" && item.ownerId === "art-1") {
            map.set(ownerLabelKey(item), { title: "Housing Law", href: "/dashboard/articles/art-1" });
          }
        }
        return map;
      },
    };

    const useCase = new GetMedia(repo, ownerLabels, "https://cdn.example.com");
    const result = await useCase.execute(makeActor(), media.id);

    expect(result.id).toBe(media.id);
    expect(result.usageCount).toBe(1);
    expect(result.urls.original).toBe(`https://cdn.example.com/originals/${media.id}/photo.jpg`);
    expect(result.usages).toEqual([
      {
        ownerType: "article",
        ownerId: "art-1",
        role: "featured_image",
        title: "Housing Law",
        href: "/dashboard/articles/art-1",
      },
    ]);
  });

  it("omits URLs for private files and works with default NullOwnerLabels", async () => {
    const repo = new InMemoryMediaRepository();
    const media = makeMedia({ bucket: "private", credit: null });
    await repo.save(media);
    await repo.replaceUsage("request", "req-1", "attachment", [media.id]);

    const useCase = new GetMedia(repo, undefined, "https://cdn.example.com");
    const result = await useCase.execute(makeActor(), media.id);

    expect(result.urls).toEqual({});
    expect(result.usages).toEqual([{ ownerType: "request", ownerId: "req-1", role: "attachment" }]);
  });
});


describe("GetMedia: a file whose processing never finished", () => {
  const started = new Date("2026-12-01T10:00:00Z");
  async function stuckRepo() {
    const repo = new InMemoryMediaRepository();
    await repo.save(
      Media.create({
        id: "stuck-1", kind: "image", bucket: "public", originalKey: "originals/stuck-1/a.jpg", originalFileName: "a.jpg",
        mimeType: "image/jpeg", bytes: 10, uploadedBy: "user-1", details: { credit: "Khaled" }, now: started,
      }),
    );
    return repo;
  }
  const at = (minutes: number) => new MovableClock(new Date(started.getTime() + minutes * 60_000));

  it("shows it as failed once the time limit has passed, so nobody waits for the nightly check", async () => {
    const repo = await stuckRepo();
    const item = await new GetMedia(repo, undefined, undefined, { clock: at(6), timeoutMs: 5 * 60_000 }).execute(makeActor(), "stuck-1");
    expect(item.status).toBe("failed");
    expect((await repo.findById("stuck-1"))?.props.status).toBe("failed");
  });

  it("leaves it processing inside the time limit", async () => {
    const repo = await stuckRepo();
    const item = await new GetMedia(repo, undefined, undefined, { clock: at(2), timeoutMs: 5 * 60_000 }).execute(makeActor(), "stuck-1");
    expect(item.status).toBe("processing");
  });

  it("never fails it when no time limit is set (a worker retries on its own)", async () => {
    const repo = await stuckRepo();
    const item = await new GetMedia(repo).execute(makeActor(), "stuck-1");
    expect(item.status).toBe("processing");
  });
});
