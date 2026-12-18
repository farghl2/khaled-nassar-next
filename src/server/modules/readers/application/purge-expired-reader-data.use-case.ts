import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { ContactMessageRepository } from "../domain/contact-message-repository";
import { contactMessageCutoffs } from "../domain/retention";

const BATCH = 500;
/** One night deletes at most 20 batches; anything left goes the next night. */
const MAX_BATCHES = 20;

/**
 * The nightly purge (spec 09 §3.7, §7 `purge-reader-data`): every retention rule, in batches of 500. One audit
 * entry per night with the counts only, when something was deleted.
 */
export class PurgeExpiredReaderData {
  constructor(
    private readonly messages: ContactMessageRepository,
    private readonly audit: AuditLog,
    private readonly clock: ClockPort,
  ) {}

  async execute(): Promise<{ contactMessages: number }> {
    const cutoffs = contactMessageCutoffs(this.clock.now());
    let contactMessages = 0;
    for (let batch = 0; batch < MAX_BATCHES; batch++) {
      const deleted = await this.messages.deleteExpired(cutoffs, BATCH);
      contactMessages += deleted;
      if (deleted < BATCH) break;
    }
    if (contactMessages > 0) {
      await this.audit.record({ actorId: null, action: "reader_data_purged", entityType: "reader_data", details: { counts: { contact_message: contactMessages } } });
    }
    return { contactMessages };
  }
}
