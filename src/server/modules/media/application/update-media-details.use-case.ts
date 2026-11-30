import type { ClockPort } from "@/server/platform/clock/clock.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { MediaDto, UpdateMediaDetailsRequestDto } from "@/shared/contracts/media.contract";
import { MediaNotFoundError } from "../domain/media-errors";
import { toMediaDto } from "./media-mapper";
import type { MediaRepository } from "./ports/media-repository.port";

/** Updates editable metadata fields on a media item, enforcing credit rules after merge. */
export class UpdateMediaDetails {
  constructor(
    private readonly media: MediaRepository,
    private readonly clock: ClockPort,
    private readonly publicMediaUrl?: string,
  ) {}

  async execute(actor: Actor, id: string, patch: UpdateMediaDetailsRequestDto): Promise<MediaDto> {
    requirePermission(actor, "media");

    const item = await this.media.findById(id);
    if (!item) throw new MediaNotFoundError();

    item.updateDetails(patch, this.clock.now());
    await this.media.save(item);

    const usageCount = await this.media.countUsage(id);
    return toMediaDto(item, usageCount, this.publicMediaUrl);
  }
}
