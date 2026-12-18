// Public surface of the media module. Importing it also registers its routes in the OpenAPI document.
import "./http/media.openapi";

export { createCompleteUploadHandler, createStartUploadHandler } from "./http/media-uploads.routes";
export {
  createDeleteMediaHandler,
  createGetMediaHandler,
  createListMediaHandler,
  createPrivateLinkHandler,
  createUpdateMediaDetailsHandler,
} from "./http/media-library.routes";
export { AssertMediaUsable, type AssertMediaUsableInput, type AssertMediaUsableResult } from "./application/assert-media-usable.use-case";
export { RecordMediaUsage, type RecordMediaUsageInput } from "./application/record-media-usage.use-case";
export { GetMediaSummaries, type MediaSummary } from "./application/get-media-summaries.use-case";
export { ListPublicImageCredits, type PublicImageCredit } from "./application/list-public-image-credits.use-case";
export {
  CompletePublicUpload,
  CreateReaderFileDownload,
  DeleteReaderFile,
  GetReaderFiles,
  StartPublicUpload,
  type ReaderFile,
  type ReaderUploadStart,
} from "./application/reader-files.use-cases";
export { PROCESS_MEDIA_JOB, PROCESS_MEDIA_JOB_OPTIONS } from "./application/media-jobs";
