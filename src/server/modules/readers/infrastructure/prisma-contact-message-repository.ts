import type { PrismaClient } from "@/server/platform/database/prisma-client";
import { activePrismaClient } from "@/server/platform/database/prisma-transaction-runner";
import { ContactMessage, type ContactMessageProps } from "../domain/contact-message";
import type { ContactMessageFilter, ContactMessageMatch, ContactMessageRepository } from "../domain/contact-message-repository";

type Row = {
  id: string;
  type: ContactMessageProps["type"];
  name: string;
  contact: string;
  contactKind: ContactMessageProps["contactKind"];
  message: string;
  language: ContactMessageProps["language"];
  status: ContactMessageProps["status"];
  isSuspectedSpam: boolean;
  repliedAt: Date | null;
  statusChangedAt: Date;
  createdAt: Date;
};

const toDomain = (row: Row): ContactMessage =>
  ContactMessage.restore({
    id: row.id,
    type: row.type,
    name: row.name,
    contact: row.contact,
    contactKind: row.contactKind,
    message: row.message,
    language: row.language,
    status: row.status,
    suspectedSpam: row.isSuspectedSpam,
    repliedAt: row.repliedAt,
    statusChangedAt: row.statusChangedAt,
    createdAt: row.createdAt,
  });

/** What the inbox search and "Find reader data" match against. */
const searchTextOf = (props: ContactMessageProps) => `${props.name}\n${props.contact}\n${props.message}`.toLowerCase();

/** Contact messages in PostgreSQL (ERD Area 6). Joins the caller's transaction when there is one. */
export class PrismaContactMessageRepository implements ContactMessageRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db() {
    return activePrismaClient(this.prisma);
  }

  async save(message: ContactMessage): Promise<void> {
    const { props } = message;
    const data = {
      type: props.type,
      name: props.name,
      contact: props.contact,
      contactKind: props.contactKind,
      message: props.message,
      language: props.language,
      status: props.status,
      isSuspectedSpam: props.suspectedSpam,
      repliedAt: props.repliedAt,
      statusChangedAt: props.statusChangedAt,
      searchText: searchTextOf(props),
    };
    await this.db.contactMessage.upsert({ where: { id: props.id }, create: { id: props.id, createdAt: props.createdAt, ...data }, update: data });
  }

  async findById(id: string): Promise<ContactMessage | null> {
    const row = await this.db.contactMessage.findUnique({ where: { id } });
    return row ? toDomain(row) : null;
  }

  async findByIds(ids: readonly string[]): Promise<ContactMessage[]> {
    if (ids.length === 0) return [];
    const rows = await this.db.contactMessage.findMany({ where: { id: { in: [...ids] } } });
    return rows.map(toDomain);
  }

  async list(filter: ContactMessageFilter): Promise<{ items: ContactMessage[]; total: number }> {
    const where = {
      isSuspectedSpam: filter.spam,
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.type ? { type: filter.type } : {}),
      ...(filter.q ? { searchText: { contains: filter.q.toLowerCase() } } : {}),
    };
    const [rows, total] = await Promise.all([
      this.db.contactMessage.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (filter.page - 1) * filter.pageSize, take: filter.pageSize }),
      this.db.contactMessage.count({ where }),
    ]);
    return { items: rows.map(toDomain), total };
  }

  async countUnread(): Promise<number> {
    return this.db.contactMessage.count({ where: { status: "unread", isSuspectedSpam: false } });
  }

  async delete(id: string): Promise<void> {
    await this.db.contactMessage.deleteMany({ where: { id } });
  }

  async deleteMany(ids: readonly string[]): Promise<number> {
    if (ids.length === 0) return 0;
    const { count } = await this.db.contactMessage.deleteMany({ where: { id: { in: [...ids] } } });
    return count;
  }

  async findReaderData(input: { contacts: readonly string[]; name: string | null; limit: number }): Promise<ContactMessageMatch[]> {
    const or = [
      ...(input.contacts.length > 0 ? [{ contact: { in: [...input.contacts] } }] : []),
      ...(input.name ? [{ name: { contains: input.name, mode: "insensitive" as const } }] : []),
    ];
    if (or.length === 0) return [];
    const rows = await this.db.contactMessage.findMany({
      where: { OR: or },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: input.limit,
      select: { id: true, type: true, name: true, contact: true, createdAt: true },
    });
    return rows;
  }

  async deleteExpired(cutoffs: { archivedBefore: Date; receivedBefore: Date; deletionRequestDoneBefore: Date; spamBefore: Date }, limit: number): Promise<number> {
    const rows = await this.db.contactMessage.findMany({
      where: {
        OR: [
          { isSuspectedSpam: true, createdAt: { lt: cutoffs.spamBefore } },
          { isSuspectedSpam: false, status: "archived", type: "data_deletion", statusChangedAt: { lt: cutoffs.deletionRequestDoneBefore } },
          { isSuspectedSpam: false, status: "archived", type: { not: "data_deletion" }, statusChangedAt: { lt: cutoffs.archivedBefore } },
          { isSuspectedSpam: false, status: { not: "archived" }, createdAt: { lt: cutoffs.receivedBefore } },
        ],
      },
      select: { id: true },
      orderBy: { createdAt: "asc" },
      take: limit,
    });
    return this.deleteMany(rows.map((row) => row.id));
  }
}
