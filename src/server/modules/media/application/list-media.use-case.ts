import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { ListMediaQueryDto, MediaDto } from "@/shared/contracts/media.contract";
import { toMediaDto } from "./media-mapper";
import type { MediaRepository } from "./ports/media-repository.port";

const DEFAULT_PAGE_SIZE = 24;
const MAX_PAGE_SIZE = 50;

export interface ListMediaResult {
  items: MediaDto[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
  };
}

/** Lists media library items with optional kind, status, and text filters, newest first. */
export class ListMedia {
  constructor(
    private readonly media: MediaRepository,
    private readonly publicMediaUrl?: string,
  ) {}

  async execute(actor: Actor, query: Partial<ListMediaQueryDto> = {}): Promise<ListMediaResult> {
    requirePermission(actor, "media");

    const page = Math.max(1, Math.trunc(query.page ?? 1));
    const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, Math.trunc(query.pageSize ?? DEFAULT_PAGE_SIZE)));
    const q = query.q?.trim() || undefined;

    const { items, total, usageCounts } = await this.media.list({
      kind: query.kind,
      status: query.status,
      q,
      page,
      pageSize,
    });

    return {
      items: items.map((item) => toMediaDto(item, usageCounts.get(item.id) ?? 0, this.publicMediaUrl)),
      meta: { page, pageSize, total },
    };
  }
}
