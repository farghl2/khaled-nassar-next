import type { Media, MediaStatus } from "../../domain/media";
import type { MediaUsageRef } from "../../domain/media-errors";
import type { MediaKind } from "../../domain/media-kind";

export interface MediaListFilter {
  kind?: MediaKind;
  status?: MediaStatus;
  q?: string;
  page: number;
  pageSize: number;
}

export interface MediaRepository {
  save(media: Media): Promise<void>;
  findById(id: string): Promise<Media | null>;
  /** Media still in processing whose last change is older than the cutoff. */
  findProcessingUpdatedBefore(cutoff: Date): Promise<Media[]>;
  list(filter: MediaListFilter): Promise<{ items: Media[]; total: number; usageCounts: Map<string, number> }>;
  delete(id: string): Promise<void>;
  usageOf(mediaId: string): Promise<MediaUsageRef[]>;
  countUsage(mediaId: string): Promise<number>;
  replaceUsage(ownerType: string, ownerId: string, role: string, mediaIds: readonly string[]): Promise<void>;
  /** Ready public images that something uses, newest first (the photo credits page, spec 08 §2.17). */
  listUsedPublicImages(): Promise<Media[]>;
}
