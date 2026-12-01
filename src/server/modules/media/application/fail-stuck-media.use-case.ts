import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { MediaRepository } from "./ports/media-repository.port";

export const STUCK_PROCESSING_REASON = "Processing didn't finish. Upload the file again.";

/** On Vercel a processing run lasts at most 60 seconds, so 5 minutes means it was stopped. */
export const INLINE_PROCESSING_TIMEOUT_MS = 5 * 60_000;

/**
 * Marks files whose processing never finished as failed, so the library shows "Upload again"
 * instead of "processing" forever. Runs nightly; GetMedia applies the same rule when a file is opened.
 */
export class FailStuckMedia {
  constructor(
    private readonly media: MediaRepository,
    private readonly clock: ClockPort,
    private readonly timeoutMs: number,
  ) {}

  async execute(): Promise<{ failed: number }> {
    const now = this.clock.now();
    const stuck = await this.media.findProcessingUpdatedBefore(new Date(now.getTime() - this.timeoutMs));
    for (const item of stuck) {
      item.markFailed(STUCK_PROCESSING_REASON, now);
      await this.media.save(item);
    }
    return { failed: stuck.length };
  }
}
