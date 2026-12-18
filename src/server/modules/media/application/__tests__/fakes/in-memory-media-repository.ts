import { Media } from "../../../domain/media";
import type { MediaUsageRef } from "../../../domain/media-errors";
import type { MediaListFilter, MediaRepository } from "../../ports/media-repository.port";

export class InMemoryMediaRepository implements MediaRepository {
  items = new Map<string, Media>();
  usages: MediaUsageRef[] = [];

  async save(media: Media): Promise<void> {
    this.items.set(media.id, new Media({ ...media.props }));
  }

  async findById(id: string): Promise<Media | null> {
    const found = this.items.get(id);
    return found ? new Media({ ...found.props }) : null;
  }

  async findProcessingUpdatedBefore(cutoff: Date): Promise<Media[]> {
    const all = await Promise.all([...this.items.keys()].map((id) => this.findById(id)));
    return all.filter((m): m is Media => m !== null && m.props.status === "processing" && m.props.updatedAt < cutoff);
  }

  async list(filter: MediaListFilter): Promise<{ items: Media[]; total: number; usageCounts: Map<string, number> }> {
    const q = filter.q?.trim().toLowerCase();
    const filtered = [...this.items.values()]
      .filter((m) => m.props.uploadedBy !== null)
      .filter((m) => (!filter.kind || m.props.kind === filter.kind) && (!filter.status || m.props.status === filter.status))
      .filter((m) => {
        if (!q) return true;
        const haystack = [m.props.originalFileName, m.props.altAr, m.props.altEn, m.props.captionAr, m.props.captionEn]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => b.props.createdAt.getTime() - a.props.createdAt.getTime());

    const pageSize = Math.min(Math.max(1, filter.pageSize), 50);
    const start = (Math.max(1, filter.page) - 1) * pageSize;
    const pageItems = filtered.slice(start, start + pageSize).map((m) => new Media({ ...m.props }));
    const byMedia = new Map<string, number>();
    for (const item of pageItems) {
      byMedia.set(item.id, this.usages.filter((u) => (u as MediaUsageRef & { mediaId?: string }).mediaId === item.id).length);
    }
    return { items: pageItems, total: filtered.length, usageCounts: byMedia };
  }

  async delete(id: string): Promise<void> {
    this.items.delete(id);
  }

  async usageOf(mediaId: string): Promise<MediaUsageRef[]> {
    return this.usages.filter((u) => (u as MediaUsageRef & { mediaId?: string }).mediaId === mediaId);
  }

  async countUsage(mediaId: string): Promise<number> {
    return (await this.usageOf(mediaId)).length;
  }

  async replaceUsage(ownerType: string, ownerId: string, role: string, mediaIds: readonly string[]): Promise<void> {
    this.usages = this.usages.filter((u) => !(u.ownerType === ownerType && u.ownerId === ownerId && u.role === role));
    for (const mediaId of new Set(mediaIds)) {
      if (!this.items.has(mediaId)) throw new Error(`Media ${mediaId} not found`);
      this.usages.push({ ownerType, ownerId, role, mediaId } as MediaUsageRef & { mediaId: string });
    }
  }

  async listUsedPublicImages(): Promise<Media[]> {
    const used = new Set(this.usages.map((usage) => (usage as MediaUsageRef & { mediaId?: string }).mediaId));
    return [...this.items.values()]
      .filter((item) => item.props.kind === "image" && item.props.bucket === "public" && item.props.status === "ready" && used.has(item.id))
      .map((item) => new Media({ ...item.props }));
  }
}
