import type { TransactionRunner } from "@/server/platform/database/transaction-runner.port";
import { MediaNotFoundError } from "../domain/media-errors";
import type { MediaRepository } from "./ports/media-repository.port";

export interface RecordMediaUsageInput {
  ownerType: string;
  ownerId: string;
  role: string;
  mediaIds: readonly string[];
}

/** Public use case for owning modules to record which media items they reference. */
export class RecordMediaUsage {
  constructor(
    private readonly media: MediaRepository,
    private readonly tx: TransactionRunner,
  ) {}

  async execute(input: RecordMediaUsageInput): Promise<void> {
    const uniqueIds = [...new Set(input.mediaIds)];
    for (const mediaId of uniqueIds) {
      const found = await this.media.findById(mediaId);
      if (!found) throw new MediaNotFoundError();
    }

    await this.tx.run(async () => {
      await this.media.replaceUsage(input.ownerType, input.ownerId, input.role, uniqueIds);
    });
  }
}
