import { can, type Actor } from "@/server/platform/permissions/actor";
import type { Permission } from "@/shared/vocabulary/permissions";

/** One tab of the inbox and its unread count (spec 09 §3.5). Spec 10 adds `requests`. */
export type InboxKind = "messages" | "questions" | "requests";

export interface InboxCounter {
  readonly kind: InboxKind;
  readonly permission: Permission;
  countUnread(): Promise<number>;
}

export type InboxCounts = Partial<Record<InboxKind, number>>;

/** GET /api/inbox/counts: the unread count of every tab the actor may open; others are left out. */
export class GetInboxCounts {
  constructor(private readonly counters: readonly InboxCounter[]) {}

  async execute(actor: Actor): Promise<InboxCounts> {
    const visible = this.counters.filter((counter) => can(actor, counter.permission));
    const counts = await Promise.all(visible.map(async (counter) => [counter.kind, await counter.countUnread()] as const));
    return Object.fromEntries(counts);
  }
}
