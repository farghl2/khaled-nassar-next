import { MediaNotFoundError, MediaNotReadyError, MediaTypeNotAllowedError } from "../domain/media-errors";
import type { MediaKind } from "../domain/media-kind";
import type { MediaRepository } from "./ports/media-repository.port";

export interface AssertMediaUsableInput {
  mediaId: string;
  kind: MediaKind;
  use?: string;
}

export interface AssertMediaUsableResult {
  warnings: string[];
}

const FEATURED_IMAGE_MIN_WIDTH = 1200;
/** Site settings images (spec 08 §4): a logo or About photo under 400 px looks blurry; share images want 1200 × 630. */
const SETTINGS_IMAGE_MIN_SIDE = 400;
const SHARE_IMAGE_MIN = { width: 1200, height: 630 };

/** Public use case that verifies a media item exists, matches kind, and is ready for use. */
export class AssertMediaUsable {
  constructor(private readonly media: MediaRepository) {}

  async execute(input: AssertMediaUsableInput): Promise<AssertMediaUsableResult> {
    const item = await this.media.findById(input.mediaId);
    if (!item) throw new MediaNotFoundError();
    if (item.props.kind !== input.kind) {
      throw new MediaTypeNotAllowedError(item.props.mimeType);
    }
    if (item.props.status !== "ready") {
      throw new MediaNotReadyError();
    }

    const warnings: string[] = [];
    if (input.use === "featured_image" && (item.props.width ?? 0) < FEATURED_IMAGE_MIN_WIDTH) {
      warnings.push("FEATURED_IMAGE_TOO_NARROW");
    }
    const width = item.props.width ?? 0;
    const height = item.props.height ?? 0;
    if ((input.use === "logo" || input.use === "photo" || input.use === "publisher_logo") && Math.min(width, height) < SETTINGS_IMAGE_MIN_SIDE) {
      warnings.push("IMAGE_UNDER_400PX");
    }
    if (input.use === "share_image" && (width < SHARE_IMAGE_MIN.width || height < SHARE_IMAGE_MIN.height)) {
      warnings.push("SHARE_IMAGE_TOO_SMALL");
    }
    return { warnings };
  }
}
