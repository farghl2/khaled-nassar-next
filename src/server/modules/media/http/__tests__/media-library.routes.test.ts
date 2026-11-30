import { describe, expect, it } from "vitest";
import { UnauthenticatedError } from "@/server/platform/errors/application-errors";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { MovableClock } from "@/server/platform/testing/fakes";
import { CreatePrivateLink } from "../../application/create-private-link.use-case";
import { DeleteMedia } from "../../application/delete-media.use-case";
import { GetMedia } from "../../application/get-media.use-case";
import { ListMedia } from "../../application/list-media.use-case";
import { UpdateMediaDetails } from "../../application/update-media-details.use-case";
import { InMemoryFileStorage } from "../../application/__tests__/fakes/in-memory-file-storage";
import { InMemoryMediaRepository } from "../../application/__tests__/fakes/in-memory-media-repository";
import { Media, type MediaProps } from "../../domain/media";
import {
  createDeleteMediaHandler,
  createGetMediaHandler,
  createListMediaHandler,
  createPrivateLinkHandler,
  createUpdateMediaDetailsHandler,
} from "../media-library.routes";

const SITE = "http://localhost:3000";
const ID_1 = "00000000-0000-7000-8000-000000000001";
const ID_2 = "00000000-0000-7000-8000-000000000002";
const ID_MISSING = "00000000-0000-7000-8000-000000000099";

function makeMedia(overrides: Partial<MediaProps> = {}): Media {
  const id = overrides.id ?? ID_1;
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
    altEn: "Kuwait skyline",
    captionAr: null,
    captionEn: null,
    credit: "Reuters",
    sourceUrl: null,
    license: null,
    processingError: null,
    uploadedBy: "user-editor",
    createdAt: now,
    updatedAt: now,
    ...overrides,
  });
}

function buildRoutes() {
  const mediaRepo = new InMemoryMediaRepository();
  const storage = new InMemoryFileStorage();
  const clock = new MovableClock(new Date("2026-11-30T10:00:00.000Z"));

  const resolveActor: ActorResolver = {
    async resolve(request: Request) {
      const role = request.headers.get("x-test-actor");
      if (role === "anon") throw new UnauthenticatedError();
      if (role === "reader") {
        return {
          id: "user-reader",
          name: "Reader",
          email: "reader@example.com",
          roleKey: "reader",
          roleName: { ar: "قارئ", en: "Reader" },
          isOwner: false,
          permissions: new Set(["draft"] as never[]),
          dashboardLanguage: "ar",
        };
      }
      if (role === "mediaOnly") {
        return {
          id: "user-media",
          name: "Media",
          email: "media@example.com",
          roleKey: "media",
          roleName: { ar: "وسائط", en: "Media" },
          isOwner: false,
          permissions: new Set(["media"] as never[]),
          dashboardLanguage: "ar",
        };
      }
      return {
        id: "user-editor",
        name: "Editor",
        email: "editor@example.com",
        roleKey: "editor",
        roleName: { ar: "محرر", en: "Editor" },
        isOwner: false,
        permissions: new Set(["media", "delete"] as never[]),
        dashboardLanguage: "ar",
      };
    },
  };

  return {
    mediaRepo,
    storage,
    clock,
    list: createListMediaHandler(() => new ListMedia(mediaRepo, "https://cdn.example.com"), () => resolveActor),
    get: createGetMediaHandler(() => new GetMedia(mediaRepo, undefined, "https://cdn.example.com"), () => resolveActor),
    update: createUpdateMediaDetailsHandler(
      () => new UpdateMediaDetails(mediaRepo, clock, "https://cdn.example.com"),
      () => resolveActor,
    ),
    remove: createDeleteMediaHandler(() => new DeleteMedia(mediaRepo, storage), () => resolveActor),
    privateLink: createPrivateLinkHandler(() => new CreatePrivateLink(mediaRepo, storage, clock), () => resolveActor),
  };
}

describe("Media library routes", () => {
  it("returns 401 when unauthenticated and 403 when missing permission", async () => {
    const r = buildRoutes();

    const anonList = await r.list(new Request(`${SITE}/api/media`, { headers: { "x-test-actor": "anon" } }));
    expect(anonList.status).toBe(401);

    const noMediaPerm = await r.list(new Request(`${SITE}/api/media`, { headers: { "x-test-actor": "reader" } }));
    expect(noMediaPerm.status).toBe(403);

    const noDeletePerm = await r.remove(
      new Request(`${SITE}/api/media/${ID_1}`, {
        method: "DELETE",
        headers: { Origin: SITE, "x-test-actor": "mediaOnly" },
      }),
      { params: Promise.resolve({ id: ID_1 }) },
    );
    expect(noDeletePerm.status).toBe(403);
  });

  it("lists media with pagination meta and validates query params", async () => {
    const r = buildRoutes();
    await r.mediaRepo.save(makeMedia({ id: ID_1 }));

    const badQuery = await r.list(new Request(`${SITE}/api/media?pageSize=999`));
    expect(badQuery.status).toBe(422);

    const ok = await r.list(new Request(`${SITE}/api/media?kind=image&q=skyline&page=1&pageSize=10`));
    expect(ok.status).toBe(200);
    const body = (await ok.json()) as { data: Array<{ id: string }>; meta: { page: number; pageSize: number; total: number } };
    expect(body.data).toHaveLength(1);
    expect(body.data[0]?.id).toBe(ID_1);
    expect(body.meta).toEqual({ page: 1, pageSize: 10, total: 1 });
  });

  it("gets media with usages and returns 404 when missing", async () => {
    const r = buildRoutes();
    const media = makeMedia({ id: ID_1 });
    await r.mediaRepo.save(media);
    await r.mediaRepo.replaceUsage("article", "art-1", "featured_image", [ID_1]);

    const notFound = await r.get(new Request(`${SITE}/api/media/${ID_MISSING}`), {
      params: Promise.resolve({ id: ID_MISSING }),
    });
    expect(notFound.status).toBe(404);

    const ok = await r.get(new Request(`${SITE}/api/media/${ID_1}`), {
      params: Promise.resolve({ id: ID_1 }),
    });
    expect(ok.status).toBe(200);
    const body = (await ok.json()) as { data: { id: string; usages: Array<{ ownerId: string }> } };
    expect(body.data.id).toBe(ID_1);
    expect(body.data.usages).toHaveLength(1);
    expect(body.data.usages[0]?.ownerId).toBe("art-1");
  });

  it("updates media details (200) and maps 404 and 422 MEDIA_CREDIT_REQUIRED", async () => {
    const r = buildRoutes();
    await r.mediaRepo.save(makeMedia({ id: ID_1 }));

    const notFound = await r.update(
      new Request(`${SITE}/api/media/${ID_MISSING}`, {
        method: "PATCH",
        headers: { Origin: SITE, "Content-Type": "application/json" },
        body: JSON.stringify({ altEn: "Updated" }),
      }),
      { params: Promise.resolve({ id: ID_MISSING }) },
    );
    expect(notFound.status).toBe(404);

    const creditErr = await r.update(
      new Request(`${SITE}/api/media/${ID_1}`, {
        method: "PATCH",
        headers: { Origin: SITE, "Content-Type": "application/json" },
        body: JSON.stringify({ credit: "" }),
      }),
      { params: Promise.resolve({ id: ID_1 }) },
    );
    expect(creditErr.status).toBe(422);
    expect(((await creditErr.json()) as { error: { code: string } }).error.code).toBe("MEDIA_CREDIT_REQUIRED");

    const ok = await r.update(
      new Request(`${SITE}/api/media/${ID_1}`, {
        method: "PATCH",
        headers: { Origin: SITE, "Content-Type": "application/json" },
        body: JSON.stringify({ captionEn: "Downtown Kuwait" }),
      }),
      { params: Promise.resolve({ id: ID_1 }) },
    );
    expect(ok.status).toBe(200);
    expect(((await ok.json()) as { data: { captionEn: string } }).data.captionEn).toBe("Downtown Kuwait");
  });

  it("deletes unused media (204) and returns 409 MEDIA_IN_USE with meta.usages when in use", async () => {
    const r = buildRoutes();
    await r.mediaRepo.save(makeMedia({ id: ID_1 }));
    await r.mediaRepo.save(makeMedia({ id: ID_2 }));
    await r.mediaRepo.replaceUsage("article", "art-1", "featured_image", [ID_1]);

    const inUse = await r.remove(
      new Request(`${SITE}/api/media/${ID_1}`, {
        method: "DELETE",
        headers: { Origin: SITE },
      }),
      { params: Promise.resolve({ id: ID_1 }) },
    );
    expect(inUse.status).toBe(409);
    const inUseBody = (await inUse.json()) as {
      error: { code: string };
      meta: { usages: Array<{ ownerType: string; ownerId: string; role: string }> };
    };
    expect(inUseBody.error.code).toBe("MEDIA_IN_USE");
    expect(inUseBody.meta.usages).toEqual([{ ownerType: "article", ownerId: "art-1", role: "featured_image" }]);

    const deleted = await r.remove(
      new Request(`${SITE}/api/media/${ID_2}`, {
        method: "DELETE",
        headers: { Origin: SITE },
      }),
      { params: Promise.resolve({ id: ID_2 }) },
    );
    expect(deleted.status).toBe(204);
  });

  it("issues private links (200) and returns 404 or 409 for public media", async () => {
    const r = buildRoutes();
    await r.mediaRepo.save(makeMedia({ id: ID_1, bucket: "public" }));
    await r.mediaRepo.save(
      makeMedia({
        id: ID_2,
        kind: "document",
        bucket: "private",
        originalKey: `originals/${ID_2}/sample.pdf`,
        credit: null,
      }),
    );

    const notFound = await r.privateLink(new Request(`${SITE}/api/media/${ID_MISSING}/private-link`), {
      params: Promise.resolve({ id: ID_MISSING }),
    });
    expect(notFound.status).toBe(404);

    const conflict = await r.privateLink(new Request(`${SITE}/api/media/${ID_1}/private-link`), {
      params: Promise.resolve({ id: ID_1 }),
    });
    expect(conflict.status).toBe(409);

    const ok = await r.privateLink(new Request(`${SITE}/api/media/${ID_2}/private-link`), {
      params: Promise.resolve({ id: ID_2 }),
    });
    expect(ok.status).toBe(200);
    const body = (await ok.json()) as { data: { url: string; expiresAt: string } };
    expect(body.data.url).toContain(`private/originals/${ID_2}/sample.pdf`);
    expect(body.data.expiresAt).toBe("2026-11-30T10:05:00.000Z");
  });
});
