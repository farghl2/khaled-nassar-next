import type { z } from "zod";
import type {
  CompleteUploadRequestDto,
  ListMediaQueryDto,
  MediaBucketDto,
  MediaDto,
  MediaKindDto,
  MediaStatusDto,
  MediaUrlsDto,
  MediaUsageItemDto,
  StartUploadDataDto,
  StartUploadRequestDto,
  UpdateMediaDetailsRequestDto,
  mediaPaginationMetaSchema,
} from "@/shared/contracts/media.contract";

export type MediaKind = MediaKindDto;
export type MediaBucket = MediaBucketDto;
export type MediaStatus = MediaStatusDto;
export type MediaUrls = MediaUrlsDto;
export type MediaUsageItem = MediaUsageItemDto;
export type MediaItem = MediaDto;
export type MediaPaginationMeta = z.infer<typeof mediaPaginationMetaSchema>;

export interface MediaDetail extends MediaItem {
  usages: MediaUsageItem[];
}

export interface MediaListResult {
  items: MediaItem[];
  meta: MediaPaginationMeta;
}

export type MediaListFilters = Partial<ListMediaQueryDto>;
export type StartUploadInput = StartUploadRequestDto;
export type StartUploadResult = StartUploadDataDto;
export type CompleteUploadInput = CompleteUploadRequestDto;
export type UpdateMediaInput = UpdateMediaDetailsRequestDto;

export interface PrivateLinkResult {
  url: string;
  expiresAt: string;
}
