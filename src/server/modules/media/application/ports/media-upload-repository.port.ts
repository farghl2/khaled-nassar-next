import type { MediaUpload } from "../../domain/media-upload";

export interface MediaUploadRepository {
  save(upload: MediaUpload): Promise<void>;
  findById(id: string): Promise<MediaUpload | null>;
  delete(id: string): Promise<void>;
  findExpired(now: Date): Promise<MediaUpload[]>;
}
