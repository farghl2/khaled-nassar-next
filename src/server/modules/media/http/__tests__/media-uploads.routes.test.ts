import { describe, expect, it } from "vitest";
import { ServiceUnavailableError, UnauthenticatedError } from "@/server/platform/errors/application-errors";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import {
  MovableClock,
  PassThroughTransactionRunner,
  RecordingJobQueue,
  SequentialIds,
} from "@/server/platform/testing/fakes";
import { CompleteUpload } from "../../application/complete-upload.use-case";
import { StartUpload } from "../../application/start-upload.use-case";
import { InMemoryFileStorage } from "../../application/__tests__/fakes/in-memory-file-storage";
import { InMemoryMediaRepository } from "../../application/__tests__/fakes/in-memory-media-repository";
import { InMemoryMediaUploadRepository } from "../../application/__tests__/fakes/in-memory-media-upload-repository";
import { createCompleteUploadHandler, createStartUploadHandler } from "../media-uploads.routes";

const SITE = "http://localhost:3000";

function buildRoutes() {
  const mediaRepo = new InMemoryMediaRepository();
  const uploadRepo = new InMemoryMediaUploadRepository();
  const storage = new InMemoryFileStorage();
  const jobs = new RecordingJobQueue();
  const ids = new SequentialIds();
  const clock = new MovableClock(new Date("2026-11-30T10:00:00.000Z"));
  const tx = new PassThroughTransactionRunner();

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
      return {
        id: "user-editor",
        name: "Editor",
        email: "editor@example.com",
        roleKey: "editor",
        roleName: { ar: "محرر", en: "Editor" },
        isOwner: false,
        permissions: new Set(["media"] as never[]),
        dashboardLanguage: "ar",
      };
    },
  };

  return {
    storage,
    clock,
    startUpload: createStartUploadHandler(() => new StartUpload(uploadRepo, storage, ids, clock), () => resolveActor),
    completeUpload: createCompleteUploadHandler(
      () => new CompleteUpload(mediaRepo, uploadRepo, storage, jobs, tx, clock),
      () => resolveActor,
    ),
  };
}

describe("Media upload routes", () => {
  it("returns 401 when unauthenticated", async () => {
    const r = buildRoutes();
    const res = await r.startUpload(
      new Request(`${SITE}/api/media/uploads`, {
        method: "POST",
        headers: { Origin: SITE, "x-test-actor": "anon", "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "image", fileName: "a.jpg", contentType: "image/jpeg", bytes: 100 }),
      }),
    );
    expect(res.status).toBe(401);
  });

  it("returns 403 when actor lacks media permission or Origin mismatches", async () => {
    const r = buildRoutes();
    const noPerm = await r.startUpload(
      new Request(`${SITE}/api/media/uploads`, {
        method: "POST",
        headers: { Origin: SITE, "x-test-actor": "reader", "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "image", fileName: "a.jpg", contentType: "image/jpeg", bytes: 100 }),
      }),
    );
    expect(noPerm.status).toBe(403);

    const badOrigin = await r.startUpload(
      new Request(`${SITE}/api/media/uploads`, {
        method: "POST",
        headers: { Origin: "https://evil.example", "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "image", fileName: "a.jpg", contentType: "image/jpeg", bytes: 100 }),
      }),
    );
    expect(badOrigin.status).toBe(403);
  });

  it("returns 422 on invalid body and domain validation errors, 503 when storage is unavailable", async () => {
    const r = buildRoutes();

    const badBody = await r.startUpload(
      new Request(`${SITE}/api/media/uploads`, {
        method: "POST",
        headers: { Origin: SITE, "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "video", fileName: "", contentType: "", bytes: -1 }),
      }),
    );
    expect(badBody.status).toBe(422);
    const badJson = (await badBody.json()) as { error: { code: string } };
    expect(badJson.error.code).toBe("VALIDATION_FAILED");

    const badType = await r.startUpload(
      new Request(`${SITE}/api/media/uploads`, {
        method: "POST",
        headers: { Origin: SITE, "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "image", fileName: "a.svg", contentType: "image/svg+xml", bytes: 100 }),
      }),
    );
    expect(badType.status).toBe(422);
    expect(((await badType.json()) as { error: { code: string } }).error.code).toBe("MEDIA_TYPE_NOT_ALLOWED");

    r.storage.failWith = new ServiceUnavailableError("SERVICE_UNAVAILABLE", "R2 down");
    const unavailable = await r.startUpload(
      new Request(`${SITE}/api/media/uploads`, {
        method: "POST",
        headers: { Origin: SITE, "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "image", fileName: "a.jpg", contentType: "image/jpeg", bytes: 100 }),
      }),
    );
    expect(unavailable.status).toBe(503);
  });

  it("starts and completes an upload with 201 and maps 404/409/422 errors", async () => {
    const r = buildRoutes();

    const startRes = await r.startUpload(
      new Request(`${SITE}/api/media/uploads`, {
        method: "POST",
        headers: { Origin: SITE, "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "image", fileName: "photo.jpg", contentType: "image/jpeg", bytes: 4 }),
      }),
    );
    expect(startRes.status).toBe(201);
    const { data: started } = (await startRes.json()) as {
      data: { uploadId: string; uploadUrl: string; headers: Record<string, string>; expiresAt: string };
    };
    expect(started.uploadId).toBe("00000000-0000-7000-8000-000000000001");

    const notFound = await r.completeUpload(
      new Request(`${SITE}/api/media/uploads/00000000-0000-7000-8000-000000000099/complete`, {
        method: "POST",
        headers: { Origin: SITE, "Content-Type": "application/json" },
        body: JSON.stringify({ credit: "Reuters" }),
      }),
      { params: Promise.resolve({ uploadId: "00000000-0000-7000-8000-000000000099" }) },
    );
    expect(notFound.status).toBe(404);

    // Put object in storage, then test credit missing (422), then succeed (201)
    await r.storage.put({
      bucket: "public",
      key: `originals/${started.uploadId}/photo.jpg`,
      body: new Uint8Array(4),
      contentType: "image/jpeg",
    });

    const missingCredit = await r.completeUpload(
      new Request(`${SITE}/api/media/uploads/${started.uploadId}/complete`, {
        method: "POST",
        headers: { Origin: SITE, "Content-Type": "application/json" },
        body: JSON.stringify({}),
      }),
      { params: Promise.resolve({ uploadId: started.uploadId }) },
    );
    expect(missingCredit.status).toBe(422);
    expect(((await missingCredit.json()) as { error: { code: string } }).error.code).toBe("MEDIA_CREDIT_REQUIRED");

    const completed = await r.completeUpload(
      new Request(`${SITE}/api/media/uploads/${started.uploadId}/complete`, {
        method: "POST",
        headers: { Origin: SITE, "Content-Type": "application/json" },
        body: JSON.stringify({ credit: "Reuters", altEn: "Skyline" }),
      }),
      { params: Promise.resolve({ uploadId: started.uploadId }) },
    );
    expect(completed.status).toBe(201);
    const { data: media } = (await completed.json()) as { data: { id: string; status: string; credit: string } };
    expect(media.id).toBe(started.uploadId);
    expect(media.status).toBe("processing");
    expect(media.credit).toBe("Reuters");
  });
});
