import { describe, expect, it } from "vitest";
import { MediaUpload } from "../media-upload";

describe("MediaUpload entity", () => {
  it("expires at exactly 15 minutes after creation", () => {
    const start = new Date("2026-11-30T10:00:00Z");
    const upload = MediaUpload.start({
      id: "u1",
      kind: "image",
      bucket: "public",
      objectKey: "originals/u1/photo.jpg",
      declaredMimeType: "image/jpeg",
      declaredBytes: 1024,
      startedBy: "user-1",
      now: start,
    });

    expect(upload.isExpired(new Date("2026-11-30T10:14:59Z"))).toBe(false);
    expect(upload.isExpired(new Date("2026-11-30T10:15:00Z"))).toBe(true);
  });
});
