import { describe, expect, it } from "vitest";
import { MediaTooLargeError, MediaTypeNotAllowedError } from "../media-errors";
import { assertValidMediaUpload, maxBytesFor, isMimeAllowed } from "../media-kind";

const MB = 1024 * 1024;

describe("MediaKind rules", () => {
  it("accepts allowed image types and rejects SVG and non-images", () => {
    for (const mime of ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"]) {
      expect(isMimeAllowed("image", "public", mime)).toBe(true);
    }
    expect(isMimeAllowed("image", "public", "image/svg+xml")).toBe(false);
    expect(isMimeAllowed("image", "public", "application/pdf")).toBe(false);
  });

  it("accepts allowed audio types", () => {
    for (const mime of ["audio/mpeg", "audio/mp4", "audio/aac", "audio/x-m4a", "audio/wav", "audio/ogg", "audio/webm"]) {
      expect(isMimeAllowed("audio", "public", mime)).toBe(true);
    }
    expect(isMimeAllowed("audio", "public", "video/mp4")).toBe(false);
  });

  it("restricts public documents to PDF and allows Word docs for private samples", () => {
    expect(isMimeAllowed("document", "public", "application/pdf")).toBe(true);
    expect(isMimeAllowed("document", "public", "application/msword")).toBe(false);
    expect(isMimeAllowed("document", "private", "application/msword")).toBe(true);
    expect(
      isMimeAllowed("document", "private", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
    ).toBe(true);
  });

  it("enforces byte limits at the exact limit and one byte over", () => {
    expect(maxBytesFor("image", "public")).toBe(15 * MB);
    expect(maxBytesFor("audio", "public")).toBe(200 * MB);
    expect(maxBytesFor("document", "public")).toBe(20 * MB);
    expect(maxBytesFor("document", "private")).toBe(10 * MB);

    expect(() => assertValidMediaUpload("image", "public", "image/jpeg", 15 * MB)).not.toThrow();
    expect(() => assertValidMediaUpload("image", "public", "image/jpeg", 15 * MB + 1)).toThrow(MediaTooLargeError);
    expect(() => assertValidMediaUpload("image", "public", "image/svg+xml", 1024)).toThrow(MediaTypeNotAllowedError);
  });
});
