import { MediaUpload } from "../../../domain/media-upload";
import type { MediaUploadRepository } from "../../ports/media-upload-repository.port";

export class InMemoryMediaUploadRepository implements MediaUploadRepository {
  uploads = new Map<string, MediaUpload>();

  async save(upload: MediaUpload): Promise<void> {
    this.uploads.set(upload.id, new MediaUpload({ ...upload.props }));
  }

  async findById(id: string): Promise<MediaUpload | null> {
    const found = this.uploads.get(id);
    return found ? new MediaUpload({ ...found.props }) : null;
  }

  async delete(id: string): Promise<void> {
    this.uploads.delete(id);
  }

  async findExpired(now: Date): Promise<MediaUpload[]> {
    return [...this.uploads.values()]
      .filter((u) => u.props.expiresAt.getTime() < now.getTime())
      .map((u) => new MediaUpload({ ...u.props }));
  }
}
