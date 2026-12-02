import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { CanvasShareCardRenderer, wrapWords } from "../canvas-share-card-renderer";

describe("CanvasShareCardRenderer (spec 03 §2.7)", () => {
  it("draws landscape and portrait PNGs at the card sizes, in Arabic and English, even for very long lines", async () => {
    const renderer = new CanvasShareCardRenderer();
    const landscape = await renderer.render({ size: "landscape", language: "ar", line: "إغلاق جزئي لطريق الدائري السادس (الجهراء) حتى الخميس", kicker: "قانون الإعلام", byline: "خالد نصار", link: "example.com" });
    expect(await sharp(landscape).metadata()).toMatchObject({ format: "png", width: 1200, height: 630 });
    const portrait = await renderer.render({ size: "portrait", language: "en", line: "Kuwait's National Assembly passes the new media law ".repeat(12), kicker: null, byline: "Khaled Nassar", link: "example.com" });
    expect(await sharp(portrait).metadata()).toMatchObject({ width: 1080, height: 1920 });
  });

  it("wraps only between words and keeps a word wider than the line whole", () => {
    const measure = (value: string) => value.length;
    expect(wrapWords("one two three four", 9, measure)).toEqual(["one two", "three", "four"]);
    expect(wrapWords("  extraordinarily  long ", 5, measure)).toEqual(["extraordinarily", "long"]);
    expect(wrapWords("", 5, measure)).toEqual([]);
  });
});
