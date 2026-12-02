import { join } from "node:path";
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import type { CardInput, ShareCardRenderer } from "../application/ports/article-ports";

const FONT_DIR = join(process.cwd(), "src/server/modules/articles/infrastructure/fonts");
const FAMILY = `"Noto Naskh Arabic", "Noto Sans"`;
const BRAND = "#0E6B5C";
const SIZES = {
  landscape: { width: 1200, height: 630, pad: 64, line: 60, small: 28 },
  portrait: { width: 1080, height: 1920, pad: 88, line: 84, small: 40 },
} as const;
const MIN_POINTS = 24;
const LINE_HEIGHT = 1.45;

let fontsRegistered = false;
function registerFonts(): void {
  if (fontsRegistered) return;
  GlobalFonts.registerFromPath(join(FONT_DIR, "NotoNaskhArabic-Bold.ttf"), "Noto Naskh Arabic");
  GlobalFonts.registerFromPath(join(FONT_DIR, "NotoSans-Bold.ttf"), "Noto Sans");
  fontsRegistered = true;
}

/** Breaks text into lines that fit `width`, only between words. A single word wider than the line stays whole. */
export function wrapWords(text: string, width: number, measure: (value: string) => number): string[] {
  const lines: string[] = [];
  let current = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = current ? `${current} ${word}` : word;
    if (current && measure(candidate) > width) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Share cards with @napi-rs/canvas (spec 03 §2.7, decided B). Skia shapes Arabic with HarfBuzz and orders
 * mixed and bracketed text with the Unicode bidi rules, which next/og got wrong. Both fonts are bundled
 * (OFL, see fonts/OFL.txt), so no system fonts are needed (Vercel). Long lines shrink until they fit;
 * text is never cut mid-word.
 */
export class CanvasShareCardRenderer implements ShareCardRenderer {
  async render(input: CardInput): Promise<Buffer> {
    registerFonts();
    const size = SIZES[input.size];
    const width = size.width - size.pad * 2;
    const canvas = createCanvas(size.width, size.height);
    const context = canvas.getContext("2d");
    context.fillStyle = BRAND;
    context.fillRect(0, 0, size.width, size.height);
    context.fillStyle = "#ffffff";
    context.direction = input.language === "ar" ? "rtl" : "ltr";
    context.textAlign = "start";
    context.textBaseline = "top";
    const x = input.language === "ar" ? size.width - size.pad : size.pad;

    const fit = (text: string, points: number, maxHeight: number) => {
      for (let current = points; ; current = Math.round(current * 0.9)) {
        context.font = `bold ${current}px ${FAMILY}`;
        const lines = wrapWords(text, width, (value) => context.measureText(value).width);
        const height = lines.length * current * LINE_HEIGHT;
        if (height <= maxHeight || current <= MIN_POINTS) return { lines, points: current, height };
      }
    };
    const draw = (block: ReturnType<typeof fit>, top: number) => {
      context.font = `bold ${block.points}px ${FAMILY}`;
      block.lines.forEach((line, index) => context.fillText(line, x, top + index * block.points * LINE_HEIGHT));
    };

    if (input.kicker) draw(fit(input.kicker, size.small, size.small * LINE_HEIGHT * 2), size.pad);
    const main = fit(input.line, size.line, size.height * 0.6);
    draw(main, Math.round((size.height - main.height) / 2));
    const footer = fit(`${input.byline}  |  ${input.link}`, size.small, size.small * LINE_HEIGHT * 2);
    draw(footer, size.height - size.pad - footer.height);
    return canvas.encode("png");
  }
}

