// Public surface of the works module (spec 10): proofread works, reviews and proofreading requests.
// Importing it also registers its routes in the OpenAPI document.
import "./http/works.openapi";

export { ListAboutWorks, ListPublicReviews, ListPublicWorks } from "./application/public-works.use-cases";
export { CreateWork, DeleteWork, GetWork, ListWorks, ReorderWorks, UpdateWork, type WorksDeps } from "./application/works.use-cases";
export { CreateReview, DeleteReview, GetReview, ListReviews, ReorderReviews, SetReviewDisplay, UpdateReview, type ReviewsDeps } from "./application/reviews.use-cases";
export {
  BulkUpdateProofreadingRequests,
  DeleteProofreadingRequest,
  GetProofreadingRequest,
  GetSampleDownload,
  ListProofreadingRequests,
  ProofreadingRequestsCounter,
  UpdateProofreadingRequest,
  type RequestsDeps,
} from "./application/proofreading-requests.use-cases";
export { ProofreadingRequestsReaderData, PurgeExpiredProofreadingRequests } from "./application/request-reader-data";
export { StartSampleUpload, SubmitProofreadingRequest } from "./application/submit-proofreading-request.use-case";
export type { CoverImage, PublicWorksRefresh, RequestAlerts, SampleFile, WorkMedia } from "./application/ports/works-ports";
export type { PublicReview, PublicWork } from "./application/work-views";
export { SampleUploadInvalidError } from "./domain/works-errors";
export {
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
} from "./http/works.routes";
export {
  createBulkProofreadingRequestsHandler,
  createDeleteProofreadingRequestHandler,
  createGetProofreadingRequestHandler,
  createListProofreadingRequestsHandler,
  createSampleLinkHandler,
  createStartSampleUploadHandler,
  createSubmitProofreadingRequestHandler,
  createUpdateProofreadingRequestHandler,
} from "./http/proofreading-requests.routes";
