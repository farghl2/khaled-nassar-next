import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { SharpImageInspector } from "../sharp-image-inspector";

describe("SharpImageInspector (integration)", () => {
  const inspector = new SharpImageInspector();

  it("inspects a real JPEG and returns dimensions and hex dominant color", async () => {
    const jpeg = await sharp({
      create: { width: 120, height: 80, channels: 3, background: { r: 14, g: 107, b: 92 } },
    })
      .jpeg()
      .toBuffer();

    const result = await inspector.inspect(new Uint8Array(jpeg));
    expect(result).not.toBeNull();
    expect(result?.mimeType).toBe("image/jpeg");
    expect(result?.width).toBe(120);
    expect(result?.height).toBe(80);
    expect(result?.dominantColor).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("returns null for HTML disguised as an image", async () => {
    const html = new TextEncoder().encode("<html><body>bad</body></html>");
    await expect(inspector.inspect(html)).resolves.toBeNull();
  });

  it("strips EXIF metadata in stripLocation", async () => {
    const jpegWithExif = await sharp({
      create: { width: 64, height: 48, channels: 3, background: { r: 200, g: 100, b: 50 } },
    })
      .jpeg()
      .withMetadata({ exif: { IFD0: { Copyright: "Private GPS" } } })
      .toBuffer();

    const beforeMeta = await sharp(jpegWithExif).metadata();
    expect(beforeMeta.exif).toBeDefined();

    const stripped = await inspector.stripLocation(new Uint8Array(jpegWithExif));
    const afterMeta = await sharp(Buffer.from(stripped)).metadata();
    expect(afterMeta.exif).toBeUndefined();
    expect(afterMeta.width).toBe(64);
    expect(afterMeta.height).toBe(48);
  });
});
