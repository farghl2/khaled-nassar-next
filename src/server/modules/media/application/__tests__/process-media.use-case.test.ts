import { describe, expect, it } from "vitest";
import { MovableClock } from "@/server/platform/testing/fakes";
import { Media } from "../../domain/media";
import type { MediaBucket, MediaKind } from "../../domain/media-kind";
import { documentPreviewKey, peaksKey, processedAudioKey } from "../../domain/object-keys";
import { AUDIO_HEAD_BYTES, ProcessMedia } from "../process-media.use-case";
import { FakeAudioProcessor, FakeDocumentInspector, FakeImageInspector } from "./fakes/fake-media-processors";
import { InMemoryFileStorage } from "./fakes/in-memory-file-storage";
import { InMemoryMediaRepository } from "./fakes/in-memory-media-repository";

const JPEG_HEADER = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
const MP3_HEADER = new Uint8Array([0x49, 0x44, 0x33, 0x03, 0x00, 0x00, 0x00, 0x00]);
const PDF_HEADER = new TextEncoder().encode("%PDF-1.7\n1 0 obj\n");
const DOCX_HEADER = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
const HTML_BYTES = new TextEncoder().encode("<html><body>not an image</body></html>");

function setup() {
  const mediaRepo = new InMemoryMediaRepository();
  const storage = new InMemoryFileStorage();
  const imageInspector = new FakeImageInspector();
  const audioProcessor = new FakeAudioProcessor();
  const documentInspector = new FakeDocumentInspector();
  const clock = new MovableClock(new Date("2026-11-30T12:00:00.000Z"));

  const useCase = new ProcessMedia(
    mediaRepo,
    storage,
    imageInspector,
    audioProcessor,
    documentInspector,
    clock,
  );

  return { mediaRepo, storage, imageInspector, audioProcessor, documentInspector, clock, useCase };
}

async function seedMedia(
  mediaRepo: InMemoryMediaRepository,
  storage: InMemoryFileStorage,
  overrides: Partial<{
    id: string;
    kind: MediaKind;
    bucket: MediaBucket;
    originalKey: string;
    mimeType: string;
    bytes: Uint8Array;
    status: "processing" | "ready" | "failed";
  }> = {},
): Promise<Media> {
  const id = overrides.id ?? "media-1";
  const kind = overrides.kind ?? "image";
  const bucket = overrides.bucket ?? "public";
  const originalKey = overrides.originalKey ?? `originals/${id}/file.bin`;
  const body = overrides.bytes ?? JPEG_HEADER;
  const mimeType = overrides.mimeType ?? "image/jpeg";

  const entity = Media.create({
    id,
    kind,
    bucket,
    originalKey,
    originalFileName: "file.bin",
    mimeType,
    bytes: body.byteLength,
    uploadedBy: "user-1",
    details: { credit: bucket === "public" && kind === "image" ? "Reuters" : null },
    now: new Date("2026-11-30T11:55:00.000Z"),
  });

  if (overrides.status === "ready") {
    entity.markReady({ width: 100, height: 100 }, new Date("2026-11-30T11:56:00.000Z"));
  } else if (overrides.status === "failed") {
    entity.markFailed("Already failed", new Date("2026-11-30T11:56:00.000Z"));
  }

  await mediaRepo.save(entity);
  await storage.put({ bucket, key: originalKey, body, contentType: mimeType });
  return entity;
}

describe("ProcessMedia use case", () => {
  it("is a no-op when media is not found or not in processing status", async () => {
    const { mediaRepo, storage, useCase } = setup();

    await expect(useCase.execute({ mediaId: "missing-id" })).resolves.toBeUndefined();

    await seedMedia(mediaRepo, storage, { id: "ready-1", status: "ready" });
    await useCase.execute({ mediaId: "ready-1" });
    const loaded = await mediaRepo.findById("ready-1");
    expect(loaded?.props.status).toBe("ready");
  });

  it("processes a valid image: strips EXIF location, overwrites original, and marks ready with dimensions and dominant colour", async () => {
    const { mediaRepo, storage, imageInspector, useCase } = setup();
    const stripped = new Uint8Array([0xff, 0xd8, 0xff, 0xdb]);
    imageInspector.strippedBytes = stripped;
    imageInspector.result = {
      mimeType: "image/jpeg",
      width: 1920,
      height: 1080,
      dominantColor: "#112233",
    };

    const media = await seedMedia(mediaRepo, storage, {
      id: "img-1",
      kind: "image",
      bytes: JPEG_HEADER,
      mimeType: "image/jpeg",
    });

    await useCase.execute({ mediaId: "img-1" });

    const saved = await mediaRepo.findById("img-1");
    expect(saved?.props.status).toBe("ready");
    expect(saved?.props.width).toBe(1920);
    expect(saved?.props.height).toBe(1080);
    expect(saved?.props.dominantColor).toBe("#112233");
    expect(imageInspector.stripCalled).toBe(true);
    expect(await storage.get("public", media.props.originalKey)).toEqual(stripped);
  });

  it("rejects HTML disguised as JPEG: deletes object, marks failed without throwing", async () => {
    const { mediaRepo, storage, useCase } = setup();
    const media = await seedMedia(mediaRepo, storage, {
      id: "fake-img",
      kind: "image",
      bytes: HTML_BYTES,
      mimeType: "image/jpeg",
    });

    await expect(useCase.execute({ mediaId: "fake-img" })).resolves.toBeUndefined();

    const saved = await mediaRepo.findById("fake-img");
    expect(saved?.props.status).toBe("failed");
    expect(saved?.props.processingError).toBe("File content does not match declared type");
    expect(await storage.head("public", media.props.originalKey)).toBeNull();
  });

  it("rejects image when ImageInspector returns null: deletes object and marks failed", async () => {
    const { mediaRepo, storage, imageInspector, useCase } = setup();
    imageInspector.result = null;
    const media = await seedMedia(mediaRepo, storage, {
      id: "corrupt-img",
      kind: "image",
      bytes: JPEG_HEADER,
      mimeType: "image/jpeg",
    });

    await useCase.execute({ mediaId: "corrupt-img" });

    const saved = await mediaRepo.findById("corrupt-img");
    expect(saved?.props.status).toBe("failed");
    expect(await storage.head("public", media.props.originalKey)).toBeNull();
  });

  it("processes audio: writes normalised mp3 and peaks JSON, and marks ready with duration", async () => {
    const { mediaRepo, storage, audioProcessor, useCase } = setup();
    audioProcessor.result = {
      transcoded: { bytes: new Uint8Array([0x49, 0x44, 0x33, 0x04]), contentType: "audio/mpeg" },
      durationSeconds: 42.7,
      peaks: [0.2, 0.8, 0.4],
    };

    await seedMedia(mediaRepo, storage, {
      id: "aud-1",
      kind: "audio",
      bytes: MP3_HEADER,
      mimeType: "audio/mpeg",
    });

    await useCase.execute({ mediaId: "aud-1" });

    const saved = await mediaRepo.findById("aud-1");
    expect(saved?.props.status).toBe("ready");
    expect(saved?.props.durationSeconds).toBe(42.7);
    expect(saved?.props.processedKey).toBe(processedAudioKey("aud-1"));
    expect(saved?.props.peaksKey).toBe(peaksKey("aud-1"));

    const mp3Obj = await storage.get("public", processedAudioKey("aud-1"));
    expect(mp3Obj).toEqual(audioProcessor.result.transcoded?.bytes);

    const peaksObj = await storage.get("public", peaksKey("aud-1"));
    expect(JSON.parse(new TextDecoder().decode(peaksObj))).toEqual([0.2, 0.8, 0.4]);
  });

  it("keeps the original audio and reads at most 25 MB when the processor reads the first part (Vercel, no ffmpeg)", async () => {
    const { mediaRepo, storage, audioProcessor, useCase } = setup();
    audioProcessor.reads = "head";
    audioProcessor.result = { transcoded: null, durationSeconds: 95.2, peaks: null };
    const bigRecording = new Uint8Array(26 * 1024 * 1024);
    bigRecording.set(MP3_HEADER);

    await seedMedia(mediaRepo, storage, { id: "aud-head", kind: "audio", bytes: bigRecording, mimeType: "audio/mpeg" });
    await useCase.execute({ mediaId: "aud-head" });

    expect(audioProcessor.received).toEqual({ byteLength: AUDIO_HEAD_BYTES, totalBytes: bigRecording.byteLength, mimeType: "audio/mpeg" });
    const saved = await mediaRepo.findById("aud-head");
    expect(saved?.props).toMatchObject({ status: "ready", durationSeconds: 95.2, processedKey: null, peaksKey: null });
    expect(await storage.head("public", processedAudioKey("aud-head"))).toBeNull();
  });

  it("processes public PDF document: inspects pages and stores first-page preview", async () => {
    const { mediaRepo, storage, documentInspector, useCase } = setup();
    const preview = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d]);
    documentInspector.result = { isPdf: true, pages: 12, previewPng: preview };

    await seedMedia(mediaRepo, storage, {
      id: "doc-pub",
      kind: "document",
      bucket: "public",
      bytes: PDF_HEADER,
      mimeType: "application/pdf",
    });

    await useCase.execute({ mediaId: "doc-pub" });

    const saved = await mediaRepo.findById("doc-pub");
    expect(saved?.props.status).toBe("ready");
    expect(saved?.props.pages).toBe(12);
    expect(saved?.props.processedKey).toBe(documentPreviewKey("doc-pub"));
    expect(await storage.get("public", documentPreviewKey("doc-pub"))).toEqual(preview);
  });

  it("processes private document sample: verifies magic header only and marks ready without calling DocumentInspector", async () => {
    const { mediaRepo, storage, documentInspector, useCase } = setup();

    await seedMedia(mediaRepo, storage, {
      id: "doc-priv",
      kind: "document",
      bucket: "private",
      bytes: DOCX_HEADER,
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });

    await useCase.execute({ mediaId: "doc-priv" });

    const saved = await mediaRepo.findById("doc-priv");
    expect(saved?.props.status).toBe("ready");
    expect(documentInspector.inspectCalled).toBe(false);
  });

  it("rethrows unexpected errors on non-final attempts and keeps status processing for retry", async () => {
    const { mediaRepo, storage, audioProcessor, useCase } = setup();
    audioProcessor.failWith = new Error("ffmpeg exited with code 1");

    await seedMedia(mediaRepo, storage, {
      id: "aud-retry",
      kind: "audio",
      bytes: MP3_HEADER,
      mimeType: "audio/mpeg",
    });

    await expect(useCase.execute({ mediaId: "aud-retry", isFinalAttempt: false })).rejects.toThrow(
      "ffmpeg exited with code 1",
    );

    const saved = await mediaRepo.findById("aud-retry");
    expect(saved?.props.status).toBe("processing");
  });

  it("marks media failed with readable reason on final attempt when unexpected error occurs", async () => {
    const { mediaRepo, storage, audioProcessor, useCase } = setup();
    audioProcessor.failWith = new Error("ffmpeg crashed on corrupt stream");

    await seedMedia(mediaRepo, storage, {
      id: "aud-final",
      kind: "audio",
      bytes: MP3_HEADER,
      mimeType: "audio/mpeg",
    });

    await expect(useCase.execute({ mediaId: "aud-final", isFinalAttempt: true })).resolves.toBeUndefined();

    const saved = await mediaRepo.findById("aud-final");
    expect(saved?.props.status).toBe("failed");
    expect(saved?.props.processingError).toBe("ffmpeg crashed on corrupt stream");
  });

  it("recognizes PNG, GIF, WebP, and AVIF magic bytes and rejects when inspector returns null", async () => {
    const { mediaRepo, storage, imageInspector, useCase } = setup();
    const samples: Array<{ id: string; bytes: Uint8Array; mime: string }> = [
      { id: "img-png", bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), mime: "image/png" },
      { id: "img-gif", bytes: new TextEncoder().encode("GIF89a\x00\x00"), mime: "image/gif" },
      { id: "img-webp", bytes: new TextEncoder().encode("RIFF\x00\x00\x00\x00WEBP"), mime: "image/webp" },
      { id: "img-avif", bytes: new TextEncoder().encode("\x00\x00\x00\x18ftypavif"), mime: "image/avif" },
    ];
    for (const s of samples) {
      await seedMedia(mediaRepo, storage, { id: s.id, kind: "image", bytes: s.bytes, mimeType: s.mime });
      await useCase.execute({ mediaId: s.id });
      expect((await mediaRepo.findById(s.id))?.props.status).toBe("ready");
    }

    imageInspector.result = null;
    await seedMedia(mediaRepo, storage, { id: "img-null", kind: "image", bytes: samples[0]!.bytes, mimeType: "image/png" });
    await useCase.execute({ mediaId: "img-null" });
    expect((await mediaRepo.findById("img-null"))?.props.status).toBe("failed");
  });

  it("recognizes MP4, WAV, Ogg, WebM, and MPEG sync audio headers, legacy DOC, and non-PDF failure", async () => {
    const { mediaRepo, storage, documentInspector, useCase } = setup();
    const audioSamples = [
      { id: "aud-sync", bytes: new Uint8Array([0xff, 0xfb, 0x90, 0x00]), mime: "audio/mpeg" },
      { id: "aud-mp4", bytes: new TextEncoder().encode("\x00\x00\x00\x18ftypM4A "), mime: "audio/mp4" },
      { id: "aud-wav", bytes: new TextEncoder().encode("RIFF\x00\x00\x00\x00WAVE"), mime: "audio/wav" },
      { id: "aud-ogg", bytes: new TextEncoder().encode("OggS\x00\x02"), mime: "audio/ogg" },
      { id: "aud-webm", bytes: new Uint8Array([0x1a, 0x45, 0xdf, 0xa3]), mime: "audio/webm" },
    ];
    for (const s of audioSamples) {
      await seedMedia(mediaRepo, storage, { id: s.id, kind: "audio", bytes: s.bytes, mimeType: s.mime });
      await useCase.execute({ mediaId: s.id });
      expect((await mediaRepo.findById(s.id))?.props.status).toBe("ready");
    }

    await seedMedia(mediaRepo, storage, {
      id: "doc-old",
      kind: "document",
      bucket: "private",
      bytes: new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1]),
      mimeType: "application/msword",
    });
    await useCase.execute({ mediaId: "doc-old" });
    expect((await mediaRepo.findById("doc-old"))?.props.status).toBe("ready");

    documentInspector.result = { isPdf: false, pages: 0, previewPng: null };
    await seedMedia(mediaRepo, storage, {
      id: "doc-bad-pdf",
      kind: "document",
      bucket: "public",
      bytes: PDF_HEADER,
      mimeType: "application/pdf",
    });
    await useCase.execute({ mediaId: "doc-bad-pdf" });
    expect((await mediaRepo.findById("doc-bad-pdf"))?.props.status).toBe("failed");

    await seedMedia(mediaRepo, storage, {
      id: "aud-bad",
      kind: "audio",
      bytes: new TextEncoder().encode("NOTAUDIO"),
      mimeType: "audio/mpeg",
    });
    await useCase.execute({ mediaId: "aud-bad" });
    expect((await mediaRepo.findById("aud-bad"))?.props.status).toBe("failed");

    await seedMedia(mediaRepo, storage, {
      id: "doc-bad-priv",
      kind: "document",
      bucket: "private",
      bytes: new TextEncoder().encode("NOTADOC"),
      mimeType: "application/pdf",
    });
    await useCase.execute({ mediaId: "doc-bad-priv" });
    expect((await mediaRepo.findById("doc-bad-priv"))?.props.status).toBe("failed");
  });
});
