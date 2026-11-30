import sharp from "sharp";
import type { ImageInspectionResult, ImageInspector } from "../application/ports/image-inspector.port";

function formatToMime(format: string | undefined, compression?: string): string | null {
  switch (format) {
    case "jpeg":
      return "image/jpeg";
    case "png":
      return "image/png";
    case "webp":
      return "image/webp";
    case "gif":
      return "image/gif";
    case "avif":
      return "image/avif";
    case "heif":
      return compression === "av1" ? "image/avif" : null;
    default:
      return null;
  }
}

function toHexByte(value: number): string {
  return Math.max(0, Math.min(255, Math.round(value)))
    .toString(16)
    .padStart(2, "0");
}

/** Sharp-based ImageInspector: validates real image format, measures dimensions/colour, and strips EXIF/GPS. */
export class SharpImageInspector implements ImageInspector {
  async inspect(bytes: Uint8Array): Promise<ImageInspectionResult | null> {
    try {
      const image = sharp(bytes, { failOn: "error" });
      const metadata = await image.metadata();
      const mimeType = formatToMime(metadata.format, metadata.compression);
      if (!mimeType || !metadata.width || !metadata.height) {
        return null;
      }

      const rotated = metadata.orientation !== undefined && metadata.orientation >= 5 && metadata.orientation <= 8;
      const width = rotated ? metadata.height : metadata.width;
      const height = rotated ? metadata.width : metadata.height;

      const stats = await sharp(bytes).stats();
      const { r, g, b } = stats.dominant;
      const dominantColor = `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`;

      return { mimeType, width, height, dominantColor };
    } catch {
      return null;
    }
  }

  async stripLocation(bytes: Uint8Array): Promise<Uint8Array> {
    const buffer = await sharp(bytes).rotate().keepIccProfile().toBuffer();
    return new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  }
}
