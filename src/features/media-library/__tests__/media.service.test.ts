import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { isAxiosError } from "axios";
import { httpClient } from "@/shared/api/http-client";
import { mediaService } from "../services/media.service";
import type { MediaDetail, MediaItem } from "../types/media.types";

const BASE = "http://localhost/api";
const PRESIGNED_URL = "https://r2.example.com/presigned-upload";

const sampleMedia: MediaItem = {
  id: "00000000-0000-7000-8000-000000000001",
  kind: "image",
  bucket: "public",
  status: "ready",
  fileName: "kuwait-skyline.jpg",
  mimeType: "image/jpeg",
  bytes: 120_000,
  width: 1600,
  height: 900,
  dominantColor: "#0E6B5C",
  durationSeconds: null,
  pages: null,
  altAr: "أفق الكويت",
  altEn: "Kuwait skyline",
  captionAr: null,
  captionEn: null,
  credit: "KUNA",
  sourceUrl: null,
  license: null,
  processingError: null,
  urls: { original: "https://cdn.example.com/originals/1/kuwait-skyline.jpg" },
  usageCount: 0,
  createdAt: "2026-11-30T10:00:00.000Z",
  updatedAt: "2026-11-30T10:00:00.000Z",
};

const server = setupServer();
let originalBaseUrl: string | undefined;

describe("Service Unit Test (MSW): mediaService", () => {
  beforeAll(() => {
    originalBaseUrl = httpClient.defaults.baseURL;
    httpClient.defaults.baseURL = BASE;
    server.listen();
  });

  afterEach(() => {
    server.resetHandlers();
  });

  afterAll(() => {
    server.close();
    httpClient.defaults.baseURL = originalBaseUrl;
  });

  it("startUpload POSTs to /media/uploads and unwraps data", async () => {
    let receivedBody: unknown;
    server.use(
      http.post(`${BASE}/media/uploads`, async ({ request }) => {
        receivedBody = await request.json();
        return HttpResponse.json(
          {
            data: {
              uploadId: "00000000-0000-7000-8000-000000000010",
              uploadUrl: PRESIGNED_URL,
              headers: { "Content-Type": "image/jpeg" },
              expiresAt: "2026-11-30T10:15:00.000Z",
            },
          },
          { status: 201 },
        );
      }),
    );

    const result = await mediaService.startUpload({
      kind: "image",
      private: false,
      fileName: "photo.jpg",
      contentType: "image/jpeg",
      bytes: 120_000,
    });

    expect(receivedBody).toEqual({
      kind: "image",
      private: false,
      fileName: "photo.jpg",
      contentType: "image/jpeg",
      bytes: 120_000,
    });
    expect(result.uploadId).toBe("00000000-0000-7000-8000-000000000010");
    expect(result.uploadUrl).toBe(PRESIGNED_URL);
  });

  it("uploadFile PUTs file directly to presigned URL with headers and reports progress", async () => {
    let putCalled = false;
    let receivedContentType: string | null = null;
    server.use(
      http.put(PRESIGNED_URL, async ({ request }) => {
        putCalled = true;
        receivedContentType = request.headers.get("content-type");
        return new HttpResponse(null, { status: 200 });
      }),
    );

    const onProgress = vi.fn();
    const blob = new Blob(["hello-image"], { type: "image/jpeg" });

    await mediaService.uploadFile(PRESIGNED_URL, blob, { "Content-Type": "image/jpeg" }, onProgress);

    expect(putCalled).toBe(true);
    expect(receivedContentType).toBe("image/jpeg");
    expect(onProgress).toHaveBeenCalled();
    expect(onProgress.mock.calls.at(-1)?.[0]).toBe(100);
  });

  it("completeUpload POSTs to /media/uploads/:uploadId/complete and returns MediaItem", async () => {
    const uploadId = "00000000-0000-7000-8000-000000000010";
    server.use(
      http.post(`${BASE}/media/uploads/${uploadId}/complete`, async () => {
        return HttpResponse.json({ data: { ...sampleMedia, status: "processing" } }, { status: 201 });
      }),
    );

    const result = await mediaService.completeUpload(uploadId, { credit: "KUNA" });
    expect(result.status).toBe("processing");
    expect(result.credit).toBe("KUNA");
  });

  it("list GETs /media with query params and returns items and meta", async () => {
    let queryString = "";
    server.use(
      http.get(`${BASE}/media`, ({ request }) => {
        queryString = new URL(request.url).searchParams.toString();
        return HttpResponse.json({
          data: [sampleMedia],
          meta: { page: 2, pageSize: 24, total: 30 },
        });
      }),
    );

    const result = await mediaService.list({ kind: "image", status: "ready", q: "kuwait", page: 2 });
    expect(queryString).toContain("kind=image");
    expect(queryString).toContain("status=ready");
    expect(queryString).toContain("q=kuwait");
    expect(queryString).toContain("page=2");
    expect(result.items).toHaveLength(1);
    expect(result.meta).toEqual({ page: 2, pageSize: 24, total: 30 });
  });

  it("get GETs /media/:id and returns MediaDetail with usages", async () => {
    const detail: MediaDetail = {
      ...sampleMedia,
      usages: [{ ownerType: "article", ownerId: "a1", role: "featured_image" }],
    };
    server.use(
      http.get(`${BASE}/media/${sampleMedia.id}`, () => HttpResponse.json({ data: detail })),
    );

    const result = await mediaService.get(sampleMedia.id);
    expect(result.id).toBe(sampleMedia.id);
    expect(result.usages).toHaveLength(1);
  });

  it("update PATCHes /media/:id with changed fields and returns updated MediaItem", async () => {
    server.use(
      http.patch(`${BASE}/media/${sampleMedia.id}`, async ({ request }) => {
        const body = (await request.json()) as { captionEn?: string };
        return HttpResponse.json({ data: { ...sampleMedia, captionEn: body.captionEn ?? null } });
      }),
    );

    const result = await mediaService.update(sampleMedia.id, { captionEn: "Updated caption" });
    expect(result.captionEn).toBe("Updated caption");
  });

  it("remove DELETEs /media/:id and propagates MEDIA_IN_USE 409", async () => {
    server.use(
      http.delete(`${BASE}/media/${sampleMedia.id}`, () => new HttpResponse(null, { status: 204 })),
    );
    await expect(mediaService.remove(sampleMedia.id)).resolves.toBeUndefined();

    server.use(
      http.delete(`${BASE}/media/${sampleMedia.id}`, () =>
        HttpResponse.json(
          { error: { code: "MEDIA_IN_USE", message: "Media is in use" } },
          { status: 409 },
        ),
      ),
    );
    await expect(mediaService.remove(sampleMedia.id)).rejects.toSatisfy(
      (err: unknown) => isAxiosError(err) && err.response?.data?.error?.code === "MEDIA_IN_USE",
    );
  });

  it("privateLink GETs /media/:id/private-link and returns signed url", async () => {
    server.use(
      http.get(`${BASE}/media/${sampleMedia.id}/private-link`, () =>
        HttpResponse.json({
          data: { url: "https://r2.example.com/signed-get", expiresAt: "2026-11-30T10:05:00.000Z" },
        }),
      ),
    );

    const result = await mediaService.privateLink(sampleMedia.id);
    expect(result.url).toBe("https://r2.example.com/signed-get");
  });

  it("propagates API error codes such as MEDIA_CREDIT_REQUIRED on 422", async () => {
    server.use(
      http.patch(`${BASE}/media/${sampleMedia.id}`, () =>
        HttpResponse.json(
          {
            error: {
              code: "MEDIA_CREDIT_REQUIRED",
              message: "Credit is required",
              fieldErrors: { credit: ["Required"] },
            },
          },
          { status: 422 },
        ),
      ),
    );

    await expect(mediaService.update(sampleMedia.id, { credit: "" })).rejects.toSatisfy(
      (err: unknown) =>
        isAxiosError(err) &&
        err.response?.status === 422 &&
        err.response?.data?.error?.code === "MEDIA_CREDIT_REQUIRED",
    );
  });
});
