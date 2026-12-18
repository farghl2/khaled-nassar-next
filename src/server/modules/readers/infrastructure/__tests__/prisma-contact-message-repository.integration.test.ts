import "dotenv/config";
import { afterAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { ContactMessage } from "../../domain/contact-message";
import { contactMessageCutoffs } from "../../domain/retention";
import { PrismaContactMessageRepository } from "../prisma-contact-message-repository";

describe("PrismaContactMessageRepository (PostgreSQL)", () => {
  const prisma = createPrismaClient(process.env.DATABASE_URL ?? "");
  const ids = new UuidV7Generator();
  const repo = new PrismaContactMessageRepository(prisma);
  const run = ids.newId().slice(-8);
  const made: string[] = [];
  const now = new Date("2026-12-18T10:00:00Z");
  const DAY = 24 * 60 * 60 * 1000;

  async function message(input: Partial<{ name: string; contact: string; spam: boolean; at: Date; type: "general" | "tip" | "data_deletion" }> = {}) {
    const created = ContactMessage.receive({
      id: ids.newId(),
      type: input.type ?? "general",
      name: input.name ?? `Reader ${run}`,
      contact: input.contact ?? `reader-${run}@example.com`,
      message: `A message long enough ${run}`,
      language: "en",
      suspectedSpam: input.spam ?? false,
      now: input.at ?? now,
    });
    await repo.save(created);
    made.push(created.id);
    return created;
  }

  afterAll(async () => {
    await prisma.contactMessage.deleteMany({ where: { id: { in: made } } });
    await prisma.$disconnect();
  });

  it("saves, reads back and updates a message", async () => {
    const saved = await message();
    const found = await repo.findById(saved.id);
    expect(found?.props).toEqual(saved.props);
    found?.markReplied(new Date("2026-12-18T11:00:00Z"));
    if (found) await repo.save(found);
    expect((await repo.findById(saved.id))?.props).toMatchObject({ status: "read", repliedAt: new Date("2026-12-18T11:00:00Z") });
  });

  it("searches name, contact and message in any case, and keeps spam apart", async () => {
    const plain = await message({ name: `Huda ${run}` });
    const spam = await message({ spam: true });
    const found = await repo.list({ spam: false, q: `HUDA ${run}`, page: 1, pageSize: 20 });
    expect(found.items.map((item) => item.id)).toEqual([plain.id]);
    const spamList = await repo.list({ spam: true, q: run, page: 1, pageSize: 50 });
    expect(spamList.items.map((item) => item.id)).toContain(spam.id);
  });

  it("finds reader data by exact contact or part of a name", async () => {
    const byContact = await message({ contact: `+9659${run.replace(/\D/g, "0").slice(0, 7)}` });
    const byName = await message({ name: `Nasser ${run}` });
    const contacts = await repo.findReaderData({ contacts: [byContact.props.contact], name: null, limit: 10 });
    expect(contacts.map((row) => row.id)).toEqual([byContact.id]);
    const names = await repo.findReaderData({ contacts: [], name: `nasser ${run}`, limit: 10 });
    expect(names.map((row) => row.id)).toEqual([byName.id]);
  });

  it("deletes only what the retention rules allow", async () => {
    const keep = await message({ at: new Date(now.getTime() - 100 * DAY) });
    const old = await message({ at: new Date(now.getTime() - 800 * DAY) });
    const spam = await message({ spam: true, at: new Date(now.getTime() - 40 * DAY) });
    const deleted = await repo.deleteExpired(contactMessageCutoffs(now), 500);
    expect(deleted).toBeGreaterThanOrEqual(2);
    expect(await repo.findById(keep.id)).not.toBeNull();
    expect(await repo.findById(old.id)).toBeNull();
    expect(await repo.findById(spam.id)).toBeNull();
  });

  it("refuses a message shorter than 10 characters at the database too", async () => {
    await expect(
      prisma.contactMessage.create({
        data: { id: ids.newId(), type: "general", name: "x", contact: "a@b.co", contactKind: "email", message: "short", language: "en", statusChangedAt: now, searchText: "x" },
      }),
    ).rejects.toThrow();
  });
});
