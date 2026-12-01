import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { MediaDto, MediaUsageItemDto } from "@/shared/contracts/media.contract";
import { MediaNotFoundError } from "../domain/media-errors";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import { STUCK_PROCESSING_REASON } from "./fail-stuck-media.use-case";
import { toMediaDto } from "./media-mapper";
import type { MediaRepository } from "./ports/media-repository.port";
import { NullOwnerLabels, ownerLabelKey, type OwnerLabels } from "./ports/owner-labels.port";

/** When set (no worker), a file stuck in processing past the limit is shown as failed when opened. */
export type ProcessingTimeout = { clock: ClockPort; timeoutMs: number };

export type MediaDetailsDto = MediaDto & {
  usages: MediaUsageItemDto[];
};

/** Loads a single media item with its public URLs and where it is used. */
export class GetMedia {
  constructor(
    private readonly media: MediaRepository,
    private readonly ownerLabels: OwnerLabels = new NullOwnerLabels(),
    private readonly publicMediaUrl?: string,
    private readonly processingTimeout?: ProcessingTimeout,
  ) {}

  async execute(actor: Actor, id: string): Promise<MediaDetailsDto> {
    requirePermission(actor, "media");

    const item = await this.media.findById(id);
    if (!item) throw new MediaNotFoundError();

    if (this.processingTimeout) {
      const now = this.processingTimeout.clock.now();
      if (item.isStuckProcessing(now, this.processingTimeout.timeoutMs)) {
        item.markFailed(STUCK_PROCESSING_REASON, now);
        await this.media.save(item);
      }
    }

    const rawUsages = await this.media.usageOf(id);
    const labels =
      rawUsages.length > 0
        ? await this.ownerLabels.resolve(rawUsages.map((u) => ({ ownerType: u.ownerType, ownerId: u.ownerId })))
        : new Map();

    const usages: MediaUsageItemDto[] = rawUsages.map((u) => {
      const resolved = labels.get(ownerLabelKey({ ownerType: u.ownerType, ownerId: u.ownerId }));
      const title = resolved?.title ?? u.title;
      const href = resolved?.href ?? u.href;
      return {
        ownerType: u.ownerType,
        ownerId: u.ownerId,
        role: u.role,
        ...(title !== undefined ? { title } : {}),
        ...(href !== undefined ? { href } : {}),
      };
    });

    return {
      ...toMediaDto(item, usages.length, this.publicMediaUrl),
      usages,
    };
  }
}
