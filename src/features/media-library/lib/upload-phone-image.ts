import { mediaService } from "../services/media.service";

/**
 * A phone photo into the media library (A-QUICK-01, the live composer): start, PUT straight to R2,
 * complete with the journalist's name as the credit (F-J04 "credit prefilled"). Processing finishes
 * after the response, so the id may point to an image that is still processing.
 */
export async function uploadPhoneImage(file: Blob, name: string, credit: string): Promise<string> {
  const start = await mediaService.startUpload({ kind: "image", private: false, fileName: name, contentType: file.type || "image/jpeg", bytes: file.size });
  await mediaService.uploadFile(start.uploadUrl, file, start.headers);
  const media = await mediaService.completeUpload(start.uploadId, { credit });
  return media.id;
}
