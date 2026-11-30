import { describe, expect, it } from "vitest";
import { PermissionDeniedError } from "@/server/platform/errors/application-errors";
import type { Actor } from "@/server/platform/permissions/actor";
import { Media, type MediaProps } from "../../domain/media";
import { ListMedia } from "../list-media.use-case";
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

describe("ListMedia", () => {
  it("requires media permission", async () => {
    const repo = new InMemoryMediaRepository();
    const useCase = new ListMedia(repo);

    await expect(useCase.execute(makeActor(["draft"]), {})).rejects.toBeInstanceOf(PermissionDeniedError);
  });

  it("filters by kind, status, and search text across file name, alt, and caption", async () => {
    const repo = new InMemoryMediaRepository();
    await repo.save(
      makeMedia({
        id: "00000000-0000-7000-8000-000000000001",
        kind: "image",
        status: "ready",
        originalFileName: "harbor.jpg",
        altEn: "Kuwait Harbor",
        createdAt: new Date("2026-11-30T10:00:00.000Z"),
      }),
    );
    await repo.save(
      makeMedia({
        id: "00000000-0000-7000-8000-000000000002",
        kind: "audio",
        status: "processing",
        originalFileName: "interview.mp3",
        captionAr: "مقابلة الميناء",
        credit: null,
        createdAt: new Date("2026-11-30T11:00:00.000Z"),
      }),
    );
    await repo.save(
      makeMedia({
        id: "00000000-0000-7000-8000-000000000003",
        kind: "image",
        status: "failed",
        originalFileName: "broken.jpg",
        createdAt: new Date("2026-11-30T12:00:00.000Z"),
      }),
    );

    const useCase = new ListMedia(repo, "https://cdn.example.com");

    const byKind = await useCase.execute(makeActor(), { kind: "image", status: "ready" });
    expect(byKind.items).toHaveLength(1);
    expect(byKind.items[0]?.id).toBe("00000000-0000-7000-8000-000000000001");
    expect(byKind.items[0]?.urls.original).toBe("https://cdn.example.com/originals/00000000-0000-7000-8000-000000000001/photo.jpg");
    expect(byKind.meta).toEqual({ page: 1, pageSize: 24, total: 1 });

    const bySearch = await useCase.execute(makeActor(), { q: "  الميناء  " });
    expect(bySearch.items).toHaveLength(1);
    expect(bySearch.items[0]?.id).toBe("00000000-0000-7000-8000-000000000002");
  });

  it("caps pageSize at 50 and paginates newest first", async () => {
    const repo = new InMemoryMediaRepository();
    for (let i = 1; i <= 55; i++) {
      const padded = String(i).padStart(2, "0");
      await repo.save(
        makeMedia({
          id: `00000000-0000-7000-8000-0000000000${padded}`,
          createdAt: new Date(Date.UTC(2026, 10, 30, 10, i, 0)),
        }),
      );
    }

    const useCase = new ListMedia(repo);
    const page1 = await useCase.execute(makeActor(), { page: 1, pageSize: 100 });
    expect(page1.items).toHaveLength(50);
    expect(page1.meta).toEqual({ page: 1, pageSize: 50, total: 55 });
    expect(page1.items[0]?.id).toBe("00000000-0000-7000-8000-000000000055");

    const page2 = await useCase.execute(makeActor(), { page: 2, pageSize: 100 });
    expect(page2.items).toHaveLength(5);
    expect(page2.meta).toEqual({ page: 2, pageSize: 50, total: 55 });
  });
});
