import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { StaffActivityEntryDto, StaffPaginationMetaDto } from "@/shared/contracts/staff.contract";
import { StaffNotFoundError } from "../domain/access-errors";
import type { StaffRepository } from "./ports/staff-repository.port";
import { buildPaginationMeta, DEFAULT_STAFF_PAGE_SIZE } from "./staff-member-view";

/** Lists recent audit log entries performed by a staff member, newest first. */
export class GetStaffActivity {
  constructor(private readonly staff: StaffRepository) {}

  async execute(actor: Actor, staffId: string, page: number): Promise<{ items: StaffActivityEntryDto[]; meta: StaffPaginationMetaDto }> {
    requirePermission(actor, "people");

    const member = await this.staff.findById(staffId);
    if (!member) throw new StaffNotFoundError();

    const { items, total } = await this.staff.listActivity(staffId, page, DEFAULT_STAFF_PAGE_SIZE);
    return {
      items: items.map((entry) => ({
        id: entry.id,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        details: entry.details,
        createdAt: entry.createdAt.toISOString(),
      })),
      meta: buildPaginationMeta(page, DEFAULT_STAFF_PAGE_SIZE, total),
    };
  }
}
