import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { MediaDto, MediaUsageItemDto } from "@/shared/contracts/media.contract";
import { MediaNotFoundError } from "../domain/media-errors";
import { toMediaDto } from "./media-mapper";
import type { MediaRepository } from "./ports/media-repository.port";
import { NullOwnerLabels, ownerLabelKey, type OwnerLabels } from "./ports/owner-labels.port";

export type MediaDetailsDto = MediaDto & {
  usages: MediaUsageItemDto[];
};

/** Loads a single media item with its public URLs and where it is used. */
export class GetMedia {
  constructor(
    private readonly media: MediaRepository,
    private readonly ownerLabels: OwnerLabels = new NullOwnerLabels(),
    private readonly publicMediaUrl?: string,
  ) {}

  async execute(actor: Actor, id: string): Promise<MediaDetailsDto> {
    requirePermission(actor, "media");

    const item = await this.media.findById(id);
    if (!item) throw new MediaNotFoundError();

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
