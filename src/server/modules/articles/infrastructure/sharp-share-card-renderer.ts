import { join } from "node:path";
import sharp from "sharp";
import type { CardInput, ShareCardRenderer } from "../application/ports/article-ports";

const FONT_DIR = join(process.cwd(), "src/server/modules/articles/infrastructure/fonts");
const ARABIC = join(FONT_DIR, "NotoNaskhArabic-Bold.ttf");
const LATIN = join(FONT_DIR, "NotoSans-Bold.ttf");
const FONT = "Noto Naskh Arabic, Noto Sans Bold";
const BRAND = "#0E6B5C";
const SIZES = { landscape: { width: 1200, height: 630, pad: 64, line: 60, small: 28 }, portrait: { width: 1080, height: 1920, pad: 88, line: 84, small: 40 } } as const;

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
let latinRegistered = false;

/**
 * Share cards with sharp's Pango text (spec 03 §2.7): next/og joined Arabic letters but put words in the
 * wrong order across lines and reversed text in brackets; Pango shapes and orders Arabic and mixed text
 * correctly. Both fonts are bundled (OFL, see fonts/OFL.txt), so no system fonts are needed (Vercel).
 * Long lines shrink until they fit; text is never cut mid-word.
 */
export class SharpShareCardRenderer implements ShareCardRenderer {
  async render(input: CardInput): Promise<Buffer> {
    const size = SIZES[input.size];
    const width = size.width - size.pad * 2;
    if (!latinRegistered) {
      await sharp({ text: { text: "a", font: "Noto Sans Bold 10", fontfile: LATIN } }).png().toBuffer();
      latinRegistered = true;
    }
    const text = async (value: string, points: number, maxHeight = Infinity) => {
      for (let current = points; ; current = Math.round(current * 0.9)) {
        const image = await sharp({ text: { text: `<span foreground="#ffffff">${escape(value)}</span>`, font: `${FONT} ${current}`, fontfile: ARABIC, width, rgba: true, align: "left", wrap: "word", dpi: 72 } })
          .png()
          .toBuffer({ resolveWithObject: true });
        if (image.info.height <= maxHeight || current < 24) return image;
      }
    };
    const start = (imageWidth: number) => (input.language === "ar" ? size.pad + width - imageWidth : size.pad);
    const main = await text(input.line, size.line, size.height * 0.6);
    const footer = await text(`${input.byline}  |  ${input.link}`, size.small);
    const layers = [
      { input: main.data, top: Math.round((size.height - main.info.height) / 2), left: start(main.info.width) },
      { input: footer.data, top: size.height - size.pad - footer.info.height, left: start(footer.info.width) },
    ];
    if (input.kicker) {
      const kicker = await text(input.kicker, size.small);
      layers.push({ input: kicker.data, top: size.pad, left: start(kicker.info.width) });
    }
    return sharp({ create: { width: size.width, height: size.height, channels: 4, background: BRAND } }).composite(layers).png().toBuffer();
  }
}
