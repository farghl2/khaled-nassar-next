import { describe, expect, it } from "vitest";
import { documentPreviewKey, originalKey, peaksKey, processedAudioKey, safeFileName } from "../object-keys";

describe("object-keys", () => {
  it("sanitizes Arabic names to 'file', replaces spaces with hyphens, lowercases, and caps at 80 chars", () => {
    expect(safeFileName("صورة خبر عاجل.jpg")).toBe("file");
    expect(safeFileName("My Breaking News Photo.JPG")).toBe("my-breaking-news-photo");
    expect(safeFileName("plainname")).toBe("plainname");
    expect(safeFileName("a".repeat(120) + ".png").length).toBe(80);
  });

  it("builds deterministic R2 object keys", () => {
    expect(originalKey("id-1", "My Photo.JPG", "jpg")).toBe("originals/id-1/my-photo.jpg");
    expect(originalKey("id-1", "صورة.png", "png")).toBe("originals/id-1/file.png");
    expect(originalKey("id-1", "raw", "")).toBe("originals/id-1/raw.bin");
    expect(processedAudioKey("id-1")).toBe("audio/id-1/audio.mp3");
    expect(peaksKey("id-1")).toBe("audio/id-1/peaks.json");
    expect(documentPreviewKey("id-1")).toBe("documents/id-1/first-page.webp");
  });
});
