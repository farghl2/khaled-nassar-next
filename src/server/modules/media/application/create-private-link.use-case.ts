import type { ClockPort } from "@/server/platform/clock/clock.port";
import { ConflictError } from "@/server/platform/errors/application-errors";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import { MediaNotFoundError } from "../domain/media-errors";
import type { FileStorage } from "./ports/file-storage.port";
import type { MediaRepository } from "./ports/media-repository.port";

const PRIVATE_LINK_TTL_SECONDS = 300;

export interface PrivateLinkResult {
  url: string;
  expiresAt: string;
}

/** Issues a 5-minute presigned GET URL for a file stored in the private bucket. */
export class CreatePrivateLink {
  constructor(
    private readonly media: MediaRepository,
    private readonly storage: FileStorage,
    private readonly clock: ClockPort,
  ) {}

  async execute(actor: Actor, id: string): Promise<PrivateLinkResult> {
    requirePermission(actor, "media");

    const item = await this.media.findById(id);
    // A reader's file is opened only through its request, by staff with `requests` (spec 10 §2.1).
    if (!item || item.props.uploadedBy === null) throw new MediaNotFoundError();
    if (item.props.bucket !== "private") {
      throw new ConflictError("MEDIA_NOT_PRIVATE", "Private links are only available for private files");
    }

    const url = await this.storage.presignGet({
      bucket: "private",
      key: item.props.originalKey,
      expiresInSeconds: PRIVATE_LINK_TTL_SECONDS,
    });
    const expiresAt = new Date(this.clock.now().getTime() + PRIVATE_LINK_TTL_SECONDS * 1000).toISOString();

    return { url, expiresAt };
  }
}
