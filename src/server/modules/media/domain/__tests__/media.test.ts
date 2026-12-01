import { describe, expect, it } from "vitest";
import { Media } from "../media";
import { CreditRequiredError, MediaNotReadyError } from "../media-errors";

const NOW = new Date("2026-11-30T10:00:00Z");

describe("Media entity", () => {
  it("requires credit for public images, but not for private images or audio/documents", () => {
    expect(() =>
      Media.create({
        id: "m1",
        kind: "image",
        bucket: "public",
        originalKey: "originals/m1/photo.jpg",
        originalFileName: "photo.jpg",
        mimeType: "image/jpeg",
        bytes: 1024,
        uploadedBy: "u1",
        details: { credit: "   " },
        now: NOW,
      }),
    ).toThrow(CreditRequiredError);

    const priv = Media.create({
      id: "m2",
      kind: "image",
      bucket: "private",
      originalKey: "originals/m2/photo.jpg",
      originalFileName: "photo.jpg",
      mimeType: "image/jpeg",
      bytes: 1024,
      uploadedBy: "u1",
      details: {},
      now: NOW,
    });
    expect(priv.props.credit).toBeNull();

    const audio = Media.create({
      id: "m3",
      kind: "audio",
      bucket: "public",
      originalKey: "originals/m3/clip.mp3",
      originalFileName: "clip.mp3",
      mimeType: "audio/mpeg",
      bytes: 2048,
      uploadedBy: "u1",
      details: {},
      now: NOW,
    });
    expect(audio.props.status).toBe("processing");
  });

  it("trims detail fields and converts empty strings to null", () => {
    const media = Media.create({
      id: "m1",
      kind: "image",
      bucket: "public",
      originalKey: "originals/m1/photo.jpg",
      originalFileName: "  photo.jpg  ",
      mimeType: "image/jpeg",
      bytes: 1024,
      uploadedBy: "u1",
      details: {
        altAr: "  صورة  ",
        altEn: "   ",
        captionAr: "",
        credit: "  رويترز  ",
      },
      now: NOW,
    });

    expect(media.props.originalFileName).toBe("photo.jpg");
    expect(media.props.altAr).toBe("صورة");
    expect(media.props.altEn).toBeNull();
    expect(media.props.captionAr).toBeNull();
    expect(media.props.credit).toBe("رويترز");
  });

  it("allows markReady and markFailed only from processing", () => {
    const media = Media.create({
      id: "m1",
      kind: "image",
      bucket: "public",
      originalKey: "originals/m1/photo.jpg",
      originalFileName: "photo.jpg",
      mimeType: "image/jpeg",
      bytes: 1024,
      uploadedBy: "u1",
      details: { credit: "Reuters" },
      now: NOW,
    });

    media.markReady({ width: 1200, height: 800, dominantColor: "#0e6b5c", checksumSha256: "abc" }, NOW);
    expect(media.props.status).toBe("ready");
    expect(media.props.width).toBe(1200);

    expect(() => media.markReady({ width: 100, height: 100 }, NOW)).toThrow(MediaNotReadyError);
    expect(() => media.markFailed("oops", NOW)).toThrow(MediaNotReadyError);
  });
});

describe("Media: processing that never finished", () => {
  const started = new Date("2026-12-01T10:00:00Z");
  const processing = () =>
    Media.create({
      id: "m-stuck", kind: "audio", bucket: "public", originalKey: "originals/m-stuck/a.mp3", originalFileName: "a.mp3",
      mimeType: "audio/mpeg", bytes: 10, uploadedBy: "user-1", details: {}, now: started,
    });
  const after = (minutes: number) => new Date(started.getTime() + minutes * 60_000);

  it("is stuck once processing has run longer than the time limit", () => {
    expect(processing().isStuckProcessing(after(4), 5 * 60_000)).toBe(false);
    expect(processing().isStuckProcessing(after(5), 5 * 60_000)).toBe(true);
  });

  it("is never stuck when it is ready or failed", () => {
    const ready = processing();
    ready.markReady({}, after(1));
    expect(ready.isStuckProcessing(after(60), 5 * 60_000)).toBe(false);
  });
});
