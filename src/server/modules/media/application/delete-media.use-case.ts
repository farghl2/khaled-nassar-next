import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import { MediaInUseError, MediaNotFoundError } from "../domain/media-errors";
import { documentPreviewKey, peaksKey, processedAudioKey } from "../domain/object-keys";
import type { FileStorage } from "./ports/file-storage.port";
import type { MediaRepository } from "./ports/media-repository.port";

/** Deletes an unused media row and best-effort deletes its storage objects. */
export class DeleteMedia {
  constructor(
    private readonly media: MediaRepository,
    private readonly storage: FileStorage,
  ) {}

  async execute(actor: Actor, id: string): Promise<void> {
    requirePermission(actor, "delete");

    const item = await this.media.findById(id);
    if (!item) throw new MediaNotFoundError();

    const usageCount = await this.media.countUsage(id);
    if (usageCount > 0) {
      const usages = (await this.media.usageOf(id)).map((u) => ({
        ownerType: u.ownerType,
        ownerId: u.ownerId,
        role: u.role,
        ...(u.title !== undefined ? { title: u.title } : {}),
        ...(u.href !== undefined ? { href: u.href } : {}),
      }));
      throw new MediaInUseError(usages);
    }

    await this.media.delete(id);

    const keys = new Set<string>([item.props.originalKey]);
    if (item.props.processedKey) keys.add(item.props.processedKey);
    if (item.props.peaksKey) keys.add(item.props.peaksKey);
    if (item.props.kind === "audio") {
      keys.add(processedAudioKey(id));
      keys.add(peaksKey(id));
    }
    if (item.props.kind === "document") {
      keys.add(documentPreviewKey(id));
    }

    for (const key of keys) {
      try {
        await this.storage.delete(item.props.bucket, key);
      } catch (error: unknown) {
        console.warn("Failed to delete media object from storage", { id, bucket: item.props.bucket, key, error });
      }
    }
  }
}
