import { UnauthenticatedError } from "@/server/platform/errors/application-errors";
import type { ActorResolver } from "@/server/platform/permissions/actor-resolver.port";
import { BulkUpdateProofreadingRequests, DeleteProofreadingRequest, GetProofreadingRequest, GetSampleDownload, ListProofreadingRequests, UpdateProofreadingRequest } from "../../application/proofreading-requests.use-cases";
import { CreateReview, DeleteReview, GetReview, ListReviews, ReorderReviews, SetReviewDisplay, UpdateReview } from "../../application/reviews.use-cases";
import { StartSampleUpload, SubmitProofreadingRequest } from "../../application/submit-proofreading-request.use-case";
import { CreateWork, DeleteWork, GetWork, ListWorks, ReorderWorks, UpdateWork } from "../../application/works.use-cases";
import { actorWith, reviewFields, seedRequest, seedReview, seedWork, workFields, worksKit } from "../../application/__tests__/works-test-kit";
import {
  createBulkProofreadingRequestsHandler,
  createDeleteProofreadingRequestHandler,
  createGetProofreadingRequestHandler,
  createListProofreadingRequestsHandler,
  createSampleLinkHandler,
  createStartSampleUploadHandler,
  createSubmitProofreadingRequestHandler,
  createUpdateProofreadingRequestHandler,
} from "../proofreading-requests.routes";
import {
  createCreateReviewHandler,
  createCreateWorkHandler,
  createDeleteReviewHandler,
  createDeleteWorkHandler,
  createGetReviewHandler,
  createGetWorkHandler,
  createListReviewsHandler,
  createListWorksHandler,
  createReorderReviewsHandler,
  createReorderWorksHandler,
  createReviewDisplayHandler,
  createUpdateReviewHandler,
  createUpdateWorkHandler,
} from "../works.routes";

const SITE = "http://localhost:3000";
const ACTORS = { proof: actorWith(["worksEdit", "reviewsEdit", "requests"]), owner: actorWith(["worksEdit", "reviewsEdit", "reviewsShow", "requests"], true), writer: actorWith(["draft"]) };

function routes() {
  const kit = worksKit();
  const resolver: ActorResolver = {
    async resolve(request: Request) {
      const name = request.headers.get("x-test-actor") ?? "proof";
      if (name === "nobody") throw new UnauthenticatedError();
      return ACTORS[name as keyof typeof ACTORS];
    },
  };
  const r = () => resolver;
  return {
    kit,
    listWorks: createListWorksHandler(() => new ListWorks(kit), r),
    createWork: createCreateWorkHandler(() => new CreateWork(kit), r),
    getWork: createGetWorkHandler(() => new GetWork(kit), r),
    updateWork: createUpdateWorkHandler(() => new UpdateWork(kit), r),
    deleteWork: createDeleteWorkHandler(() => new DeleteWork(kit), r),
    reorderWorks: createReorderWorksHandler(() => new ReorderWorks(kit), r),
    listReviews: createListReviewsHandler(() => new ListReviews(kit), r),
    createReview: createCreateReviewHandler(() => new CreateReview(kit), r),
    getReview: createGetReviewHandler(() => new GetReview(kit), r),
    updateReview: createUpdateReviewHandler(() => new UpdateReview(kit), r),
    display: createReviewDisplayHandler(() => new SetReviewDisplay(kit), r),
    deleteReview: createDeleteReviewHandler(() => new DeleteReview(kit), r),
    reorderReviews: createReorderReviewsHandler(() => new ReorderReviews(kit), r),
    startUpload: createStartSampleUploadHandler(() => new StartSampleUpload(kit.guard, kit.media)),
    submit: createSubmitProofreadingRequestHandler(() => new SubmitProofreadingRequest(kit.guard, kit.requests, kit.media, kit.alerts, kit.tx, kit.clock, kit.ids)),
    listRequests: createListProofreadingRequestsHandler(() => new ListProofreadingRequests(kit.requests), r),
    getRequest: createGetProofreadingRequestHandler(() => new GetProofreadingRequest(kit), r),
    updateRequest: createUpdateProofreadingRequestHandler(() => new UpdateProofreadingRequest(kit), r),
    deleteRequest: createDeleteProofreadingRequestHandler(() => new DeleteProofreadingRequest(kit), r),
    bulk: createBulkProofreadingRequestsHandler(() => new BulkUpdateProofreadingRequests(kit), r),
    sampleLink: createSampleLinkHandler(() => new GetSampleDownload(kit), r),
  };
}

const staff = (method: string, path: string, body?: unknown, actorName = "proof", origin = SITE) =>
  new Request(`${SITE}${path}`, { method, headers: { "x-test-actor": actorName, Origin: origin, "Content-Type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const publicPost = (path: string, body: unknown, origin = SITE) =>
  new Request(`${SITE}${path}`, { method: "POST", headers: { Origin: origin, "Content-Type": "application/json", "X-Forwarded-For": "203.0.113.9" }, body: JSON.stringify(body) });
const id = (value: string) => ({ params: Promise.resolve({ id: value }) });
const UUID = "00000000-0000-7000-8000-00000000ffff";

describe("works routes (spec 10 §5)", () => {
  it("creates, reads, updates, reorders and deletes works", async () => {
    const r = routes();
    const created = await r.createWork(staff("POST", "/api/works", workFields()), undefined);
    expect(created.status).toBe(201);
    const work = (await created.json()).data;
    expect((await (await r.listWorks(staff("GET", "/api/works"), undefined)).json()).data).toHaveLength(1);
    expect((await r.getWork(staff("GET", `/api/works/${work.id}`), id(work.id))).status).toBe(200);
    const flipped = await r.updateWork(staff("PATCH", `/api/works/${work.id}`, { flags: { isVisible: false } }), id(work.id));
    expect((await flipped.json()).data.isVisible).toBe(false);
    const edited = await r.updateWork(staff("PATCH", `/api/works/${work.id}`, { fields: workFields({ year: 2024 }) }), id(work.id));
    expect((await edited.json()).data.year).toBe(2024);
    expect((await r.reorderWorks(staff("PUT", "/api/works/order", { ids: [work.id] }), undefined)).status).toBe(204);
    expect(await (await r.deleteWork(staff("DELETE", `/api/works/${work.id}`), id(work.id))).json()).toEqual({ data: { unlinkedReviews: 0 } });
  });

  it("answers field errors, permission, sign-in and origin", async () => {
    const r = routes();
    const invalid = await r.createWork(staff("POST", "/api/works", workFields({ kinds: [] })), undefined);
    expect(invalid.status).toBe(422);
    expect((await r.createWork(staff("POST", "/api/works", workFields(), "writer"), undefined)).status).toBe(403);
    expect((await r.listWorks(staff("GET", "/api/works", undefined, "nobody"), undefined)).status).toBe(401);
    expect((await r.createWork(staff("POST", "/api/works", workFields(), "proof", "https://evil.example"), undefined)).status).toBe(403);
    expect((await r.getWork(staff("GET", "/api/works/x"), id("not-a-uuid"))).status).toBe(422);
    expect((await r.getWork(staff("GET", `/api/works/${UUID}`), id(UUID))).status).toBe(404);
  });
});

describe("reviews routes", () => {
  it("lets the assistant save hidden reviews; showing needs reviewsShow", async () => {
    const r = routes();
    const created = await r.createReview(staff("POST", "/api/reviews", { fields: reviewFields() }), undefined);
    expect(created.status).toBe(201);
    const review = (await created.json()).data;
    expect(review.isVisible).toBe(false);
    expect((await r.display(staff("PATCH", `/api/reviews/${review.id}/display`, { isVisible: true }), id(review.id))).status).toBe(403);
    const shown = await r.display(staff("PATCH", `/api/reviews/${review.id}/display`, { isVisible: true, isPinned: true }, "owner"), id(review.id));
    expect((await shown.json()).data).toMatchObject({ isVisible: true, isPinned: true });
    expect((await r.display(staff("PATCH", `/api/reviews/${review.id}/display`, {}, "owner"), id(review.id))).status).toBe(422);
    const edited = await r.updateReview(staff("PATCH", `/api/reviews/${review.id}`, { fields: reviewFields({ quote: { ar: "نص جديد مختلف عن القديم" } }) }), id(review.id));
    expect((await edited.json()).data.isVisible).toBe(false);
    expect((await r.getReview(staff("GET", `/api/reviews/${review.id}`), id(review.id))).status).toBe(200);
    expect((await (await r.listReviews(staff("GET", "/api/reviews"), undefined)).json()).data).toHaveLength(1);
    expect((await r.reorderReviews(staff("PUT", "/api/reviews/order", { ids: [review.id] }, "owner"), undefined)).status).toBe(204);
    expect((await r.deleteReview(staff("DELETE", `/api/reviews/${review.id}`), id(review.id))).status).toBe(204);
  });

  it("refuses a visible review without permission", async () => {
    const r = routes();
    const refused = await r.createReview(staff("POST", "/api/reviews", { fields: reviewFields({ hasPermission: false }), isVisible: true }, "owner"), undefined);
    expect(refused.status).toBe(422);
    expect((await refused.json()).error.code).toBe("REVIEW_NEEDS_PERMISSION");
  });
});

describe("proofreading request routes", () => {
  async function ticketFor(r: ReturnType<typeof routes>) {
    const { ticket } = await r.kit.guard.issueTicket("proofreading", { ip: "203.0.113.9" });
    r.kit.clock.advance(5_000);
    return ticket;
  }

  it("starts a sample upload and receives a request with it", async () => {
    const r = routes();
    const ticket = await ticketFor(r);
    const started = await r.startUpload(publicPost("/api/public/proofreading-requests/sample-uploads", { ticket, fileName: "book.pdf", contentType: "application/pdf", bytes: 2048 }));
    expect(started.status).toBe(201);
    expect(started.headers.get("Cache-Control")).toBe("no-store");
    const upload = (await started.json()).data;
    const body = { name: "منى", contact: "mona@example.com", bookTitle: "ذاكرة الملح", bookLanguage: "ar", kinds: ["proofreading"], language: "ar", ticket, website: "", sample: { uploadId: upload.uploadId, uploadToken: upload.uploadToken } };
    const sent = await r.submit(publicPost("/api/public/proofreading-requests", body));
    expect(sent.status).toBe(202);
    expect(await sent.json()).toEqual({ data: { received: true } });
    expect(r.kit.requests.rows.size).toBe(1);
  });

  it("refuses another site, other file types and an expired ticket", async () => {
    const r = routes();
    const ticket = await ticketFor(r);
    expect((await r.startUpload(publicPost("/api/public/proofreading-requests/sample-uploads", { ticket, fileName: "a.pdf", contentType: "application/pdf", bytes: 10 }, "https://evil.example"))).status).toBe(403);
    expect((await r.startUpload(publicPost("/api/public/proofreading-requests/sample-uploads", { ticket, fileName: "a.exe", contentType: "application/x-msdownload", bytes: 10 }))).status).toBe(422);
    const expired = await r.startUpload(publicPost("/api/public/proofreading-requests/sample-uploads", { ticket: "old", fileName: "a.pdf", contentType: "application/pdf", bytes: 10 }));
    expect((await expired.json()).error.code).toBe("FORM_EXPIRED");
  });

  it("serves the inbox tab", async () => {
    const r = routes();
    r.kit.media.files.set("m1", { mediaId: "m1", fileName: "book.pdf", bytes: 10, mimeType: "application/pdf" });
    const request = await seedRequest(r.kit, {}, { sampleMediaId: "m1" });
    const list = await (await r.listRequests(staff("GET", "/api/proofreading-requests?status=unread&q=salt&spam=false"), undefined)).json();
    expect(list.meta).toMatchObject({ unread: 1, total: 0 });
    expect((await r.getRequest(staff("GET", `/api/proofreading-requests/${request.id}`), id(request.id))).status).toBe(200);
    expect((await (await r.updateRequest(staff("PATCH", `/api/proofreading-requests/${request.id}`, { replied: true, status: "archived" }), id(request.id))).json()).data.status).toBe("archived");
    expect((await (await r.bulk(staff("POST", "/api/proofreading-requests/bulk", { ids: [request.id], action: "read" }), undefined)).json()).data).toEqual({ updated: 0, skipped: 1 });
    expect((await (await r.sampleLink(staff("POST", `/api/proofreading-requests/${request.id}/sample-link`), id(request.id))).json()).data.url).toContain("m1");
    expect((await r.listRequests(staff("GET", "/api/proofreading-requests", undefined, "writer"), undefined)).status).toBe(403);
    expect((await r.deleteRequest(staff("DELETE", `/api/proofreading-requests/${request.id}`), id(request.id))).status).toBe(204);
  });

  it("links reviews only to works it knows", async () => {
    const r = routes();
    const work = await seedWork(r.kit);
    await seedReview(r.kit, { workId: work.id });
    expect((await (await r.getWork(staff("GET", `/api/works/${work.id}`), id(work.id))).json()).data.linkedReviews).toBe(1);
  });
});
