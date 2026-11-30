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
    return { warnings };
  }
}
