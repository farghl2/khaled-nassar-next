import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { SharpShareCardRenderer } from "../sharp-share-card-renderer";

describe("SharpShareCardRenderer (spec 03 §2.7)", () => {
  it("draws landscape and portrait PNGs at the card sizes, in Arabic and English, even for very long lines", async () => {
    const renderer = new SharpShareCardRenderer();
    const landscape = await renderer.render({ size: "landscape", language: "ar", line: "إغلاق جزئي لطريق الدائري السادس (الجهراء) حتى الخميس", kicker: "قانون الإعلام", byline: "خالد نصار", link: "example.com" });
    expect(await sharp(landscape).metadata()).toMatchObject({ format: "png", width: 1200, height: 630 });
    const portrait = await renderer.render({ size: "portrait", language: "en", line: "Kuwait's National Assembly passes the new media law ".repeat(12), kicker: null, byline: "Khaled Nassar", link: "example.com" });
    expect(await sharp(portrait).metadata()).toMatchObject({ width: 1080, height: 1920 });
  });
});
