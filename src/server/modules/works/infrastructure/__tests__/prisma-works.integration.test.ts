import "dotenv/config";
import { afterAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "@/server/platform/database/prisma-client";
import { UuidV7Generator } from "@/server/platform/ids/uuid-v7-generator";
import { ProofreadingRequest } from "../../domain/proofreading-request";
import { Review } from "../../domain/review";
import { Work } from "../../domain/work";
import { PrismaProofreadingRequestRepository } from "../prisma-proofreading-request-repository";
import { PrismaReviewRepository, PrismaWorkRepository } from "../prisma-works-repositories";

describe("Works repositories (PostgreSQL)", () => {
  const prisma = createPrismaClient(process.env.DATABASE_URL ?? "");
  const ids = new UuidV7Generator();
  const works = new PrismaWorkRepository(prisma);
  const reviews = new PrismaReviewRepository(prisma);
  const requests = new PrismaProofreadingRequestRepository(prisma);
  const run = ids.newId().slice(-8);
  const now = new Date("2026-12-18T10:00:00Z");
  const made = { works: [] as string[], reviews: [] as string[], requests: [] as string[] };

  async function work(overrides: { featured?: boolean; visible?: boolean; language?: "ar" | "en" } = {}) {
    const language = overrides.language ?? "ar";
    const created = Work.create({
      id: ids.newId(),
      fields: { title: { [language]: `Book ${run}` }, author: { [language]: "Author" }, year: 2025, bookLanguage: language, kinds: ["proofreading", "fact_checking"], isFeatured: overrides.featured ?? false, isVisible: overrides.visible ?? true, link: "https://example.com/b" },
      position: 1000 + made.works.length,
      createdBy: null,
      now,
    });
    await works.save(created);
    made.works.push(created.id);
    return created;
  }

  async function review(workId: string | null, permission = true) {
    const created = Review.create({ id: ids.newId(), fields: { workId, reviewerName: { en: `Reviewer ${run}` }, quote: { en: "Careful and kind editing." }, hasPermission: permission, reviewDate: "2026-11-30" }, position: 1000, actorId: "", now });
    created.props.permissionRecordedBy = null;
    created.props.createdBy = null;
    await reviews.save(created);
    made.reviews.push(created.id);
    return created;
  }

  afterAll(async () => {
    await prisma.review.deleteMany({ where: { id: { in: made.reviews } } });
    await prisma.work.deleteMany({ where: { id: { in: made.works } } });
    await prisma.proofreadingRequest.deleteMany({ where: { id: { in: made.requests } } });
    await prisma.$disconnect();
  });

  it("saves and reads a work back, and filters visible works by kind and language", async () => {
    const saved = await work({ featured: true });
    const english = await work({ language: "en" });
    await work({ visible: false });
    const back = await works.findById(saved.id);
    expect(back?.props).toMatchObject({ title: { ar: `Book ${run}`, en: "" }, kinds: ["proofreading", "fact_checking"], link: "https://example.com/b", isFeatured: true });
    const mine = (list: Work[]) => list.filter((item) => made.works.includes(item.id)).map((item) => item.id);
    expect(mine(await works.listVisible({}))).toEqual([saved.id, english.id]);
    expect(mine(await works.listVisible({ bookLanguage: "en", kind: "fact_checking" }))).toEqual([english.id]);
    expect(mine(await works.listVisible({ kind: "copy_editing" }))).toEqual([]);
  });

  it("keeps a review without its work when the work is deleted", async () => {
    const target = await work();
    const linked = await review(target.id);
    expect(await reviews.countForWork(target.id)).toBe(1);
    expect((await reviews.countByWork()).get(target.id)).toBe(1);
    await works.delete(target.id);
    expect((await reviews.findById(linked.id))?.props.workId).toBeNull();
    expect((await reviews.findById(linked.id))?.props.reviewDate).toBe("2026-11-30");
  });

  it("refuses a visible review without permission, and two pinned reviews", async () => {
    const hidden = await review(null, false);
    await expect(prisma.review.update({ where: { id: hidden.id }, data: { isVisible: true } })).rejects.toThrow();
    const a = await review(null);
    const b = await review(null);
    await prisma.review.update({ where: { id: a.id }, data: { isVisible: true, isPinned: true } });
    await expect(prisma.review.update({ where: { id: b.id }, data: { isVisible: true, isPinned: true } })).rejects.toThrow();
    await reviews.unpinOthers(b.id);
    expect((await reviews.findById(a.id))?.props.isPinned).toBe(false);
    expect((await reviews.listVisible()).some((item) => item.id === hidden.id)).toBe(false);
  });

  it("refuses a work without a title in its language", async () => {
    await expect(prisma.work.create({ data: { id: ids.newId(), titleEn: "x", authorEn: "y", year: 2025, bookLanguage: "ar", kinds: ["proofreading"], coverHue: 210, position: 0 } })).rejects.toThrow();
  });

  it("saves requests, searches them and finds expired ones", async () => {
    const request = ProofreadingRequest.receive({ id: ids.newId(), fields: { name: `Mona ${run}`, contact: `mona-${run}@example.com`, bookTitle: "Salt", bookLanguage: "ar", kinds: ["proofreading"], deadline: "2027-01-10", language: "ar" }, sampleMediaId: null, suspectedSpam: false, now: new Date("2020-01-01T00:00:00Z") });
    await requests.save(request);
    made.requests.push(request.id);
    expect((await requests.findById(request.id))?.props).toMatchObject({ deadline: "2027-01-10", contact: `mona-${run}@example.com` });
    expect((await requests.list({ spam: false, q: `MONA ${run}`, page: 1, pageSize: 5 })).items.map((item) => item.id)).toEqual([request.id]);
    expect((await requests.findReaderData({ contacts: [`mona-${run}@example.com`], name: null, limit: 5 })).map((item) => item.id)).toEqual([request.id]);
    const expired = await requests.listExpired({ archivedBefore: now, receivedBefore: new Date("2021-01-01T00:00:00Z"), spamBefore: now }, 500);
    expect(expired.some((item) => item.id === request.id)).toBe(true);
  });
});
