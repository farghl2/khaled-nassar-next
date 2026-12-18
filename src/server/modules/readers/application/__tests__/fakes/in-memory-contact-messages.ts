import { ContactMessage } from "../../../domain/contact-message";
import type { ContactMessageFilter, ContactMessageMatch, ContactMessageRepository } from "../../../domain/contact-message-repository";
import type { StaffAlerts } from "../../ports/staff-alerts";

/** Contact messages in memory, with the same rules as the Prisma repository. */
export class InMemoryContactMessages implements ContactMessageRepository {
  rows = new Map<string, ContactMessage>();

  async save(message: ContactMessage): Promise<void> {
    this.rows.set(message.id, ContactMessage.restore(message.props));
  }

  async findById(id: string): Promise<ContactMessage | null> {
    const row = this.rows.get(id);
    return row ? ContactMessage.restore(row.props) : null;
  }

  async findByIds(ids: readonly string[]): Promise<ContactMessage[]> {
    return ids.flatMap((id) => {
      const row = this.rows.get(id);
      return row ? [ContactMessage.restore(row.props)] : [];
    });
  }

  async list(filter: ContactMessageFilter): Promise<{ items: ContactMessage[]; total: number }> {
    const q = filter.q?.toLowerCase();
    const matching = [...this.rows.values()]
      .filter((row) => row.props.suspectedSpam === filter.spam)
      .filter((row) => !filter.status || row.props.status === filter.status)
      .filter((row) => !filter.type || row.props.type === filter.type)
      .filter((row) => !q || [row.props.name, row.props.contact, row.props.message].some((text) => text.toLowerCase().includes(q)))
      .sort((a, b) => b.props.createdAt.getTime() - a.props.createdAt.getTime() || b.id.localeCompare(a.id));
    const start = (filter.page - 1) * filter.pageSize;
    return { items: matching.slice(start, start + filter.pageSize).map((row) => ContactMessage.restore(row.props)), total: matching.length };
  }

  async countUnread(): Promise<number> {
    return [...this.rows.values()].filter((row) => row.props.status === "unread" && !row.props.suspectedSpam).length;
  }

  async delete(id: string): Promise<void> {
    this.rows.delete(id);
  }

  async deleteMany(ids: readonly string[]): Promise<number> {
    let deleted = 0;
    for (const id of ids) if (this.rows.delete(id)) deleted += 1;
    return deleted;
  }

  async findReaderData(input: { contacts: readonly string[]; name: string | null; limit: number }): Promise<ContactMessageMatch[]> {
    const name = input.name?.toLowerCase();
    return [...this.rows.values()]
      .filter((row) => input.contacts.includes(row.props.contact) || (name !== undefined && row.props.name.toLowerCase().includes(name)))
      .slice(0, input.limit)
      .map((row) => ({ id: row.id, type: row.props.type, name: row.props.name, contact: row.props.contact, createdAt: row.props.createdAt }));
  }

  async deleteExpired(cutoffs: { archivedBefore: Date; receivedBefore: Date; deletionRequestDoneBefore: Date; spamBefore: Date }, limit: number): Promise<number> {
    const expired = [...this.rows.values()].filter(({ props }) => {
      if (props.suspectedSpam) return props.createdAt < cutoffs.spamBefore;
      if (props.status === "archived") return props.statusChangedAt < (props.type === "data_deletion" ? cutoffs.deletionRequestDoneBefore : cutoffs.archivedBefore);
      return props.createdAt < cutoffs.receivedBefore;
    });
    return this.deleteMany(expired.slice(0, limit).map((row) => row.id));
  }
}

export class RecordingStaffAlerts implements StaffAlerts {
  alerts: { id: string; type: string }[] = [];
  failWith: Error | null = null;

  async newContactMessage(input: { id: string; type: string }): Promise<void> {
    if (this.failWith) throw this.failWith;
    this.alerts.push(input);
  }
}
