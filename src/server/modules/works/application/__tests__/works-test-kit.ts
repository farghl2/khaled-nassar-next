import { HmacKeyedSigner } from "@/server/platform/crypto/keyed-signer";
import type { Actor } from "@/server/platform/permissions/actor";
import { PublicFormGuard } from "@/server/platform/public-forms";
import { InMemoryRateLimiter, MovableClock, PassThroughTransactionRunner, RecordingAuditLog, SequentialIds } from "@/server/platform/testing/fakes";
import type { Permission } from "@/shared/vocabulary/permissions";
import { ProofreadingRequest, type ProofreadingRequestFields } from "../../domain/proofreading-request";
import { Review, type ReviewFields } from "../../domain/review";
import { Work, type WorkFields } from "../../domain/work";
import { FakeWorkMedia, InMemoryRequests, InMemoryReviews, InMemoryWorks, RecordingRefresh, RecordingRequestAlerts } from "./fakes/in-memory-works";

export function actorWith(permissions: Permission[], isOwner = false): Actor {
  return { id: "staff-1", name: "Staff", email: "staff@example.com", roleKey: "proof", roleName: { ar: "مساعد تدقيق", en: "Proofreading assistant" }, isOwner, permissions: new Set(permissions), dashboardLanguage: "ar" };
}

/** Everything a works use case needs, in memory, at a clock tests can move. */
export function worksKit(start = new Date("2026-12-18T10:00:00Z")) {
  const clock = new MovableClock(start);
  const reviews = new InMemoryReviews();
  const works = new InMemoryWorks(reviews);
  const guard = new PublicFormGuard(new InMemoryRateLimiter(clock), new HmacKeyedSigner(Buffer.alloc(32, 1)), new HmacKeyedSigner(Buffer.alloc(32, 2)), clock);
  return {
    clock,
    works,
    reviews,
    requests: new InMemoryRequests(),
    media: new FakeWorkMedia(),
    refresh: new RecordingRefresh(),
    alerts: new RecordingRequestAlerts(),
    audit: new RecordingAuditLog(),
    tx: new PassThroughTransactionRunner(),
    ids: new SequentialIds(),
    guard,
  };
}

export type WorksKit = ReturnType<typeof worksKit>;

let counter = 0;
const nextId = (prefix: string) => `00000000-0000-7000-8${prefix}-${String(++counter).padStart(12, "0")}`;

export function workFields(overrides: Partial<WorkFields> = {}): WorkFields {
  return { title: { ar: "ذاكرة الملح" }, author: { ar: "منى الصالح" }, year: 2025, bookLanguage: "ar", kinds: ["proofreading"], ...overrides };
}

export async function seedWork(kit: WorksKit, overrides: Partial<WorkFields> = {}, position = kit.works.rows.size): Promise<Work> {
  const work = Work.create({ id: nextId("001"), fields: workFields(overrides), position, createdBy: "staff-1", now: kit.clock.now() });
  await kit.works.save(work);
  return work;
}

export function reviewFields(overrides: Partial<ReviewFields> = {}): ReviewFields {
  return { reviewerName: { ar: "منى الصالح" }, reviewerRole: { ar: "روائية" }, quote: { ar: "دقّق الكتاب بعين صحفي وأذن أديب." }, hasPermission: true, ...overrides };
}

export async function seedReview(kit: WorksKit, overrides: Partial<ReviewFields> = {}, display: { visible?: boolean; pinned?: boolean } = {}): Promise<Review> {
  const review = Review.create({ id: nextId("002"), fields: reviewFields(overrides), position: kit.reviews.rows.size, actorId: "staff-1", now: kit.clock.now() });
  if (display.visible) review.show(kit.clock.now());
  if (display.pinned) review.pin(kit.clock.now());
  await kit.reviews.save(review);
  return review;
}

export function requestFields(overrides: Partial<ProofreadingRequestFields> = {}): ProofreadingRequestFields {
  return { name: "منى", contact: "Mona@Example.com", bookTitle: "ذاكرة الملح", bookLanguage: "ar", kinds: ["proofreading"], language: "ar", ...overrides };
}

export async function seedRequest(kit: WorksKit, overrides: Partial<ProofreadingRequestFields> = {}, extra: { sampleMediaId?: string; spam?: boolean; at?: Date } = {}): Promise<ProofreadingRequest> {
  const request = ProofreadingRequest.receive({ id: nextId("003"), fields: requestFields(overrides), sampleMediaId: extra.sampleMediaId ?? null, suspectedSpam: extra.spam ?? false, now: extra.at ?? kit.clock.now() });
  await kit.requests.save(request);
  return request;
}
