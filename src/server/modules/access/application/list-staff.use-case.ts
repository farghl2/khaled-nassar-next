import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { StaffMemberDto, StaffPaginationMetaDto } from "@/shared/contracts/staff.contract";
import type { StaffStatus } from "../domain/staff-member";
import type { StaffRepository } from "./ports/staff-repository.port";
import { buildPaginationMeta, DEFAULT_STAFF_PAGE_SIZE, toStaffMemberView } from "./staff-member-view";

export type ListStaffQuery = {
  q?: string;
  status?: StaffStatus;
  roleId?: string;
  page: number;
};

/** Lists staff accounts with search, status, and role filtering. */
export class ListStaff {
  constructor(private readonly staff: StaffRepository) {}

  async execute(actor: Actor, query: ListStaffQuery): Promise<{ items: StaffMemberDto[]; meta: StaffPaginationMetaDto }> {
    requirePermission(actor, "people");

    const [{ items, total }, roles] = await Promise.all([
      this.staff.list({ ...query, pageSize: DEFAULT_STAFF_PAGE_SIZE }),
      this.staff.listRoles(),
    ]);
    const roleMap = new Map(roles.map((role) => [role.id, role]));

    return {
      items: items.map((member) => {
        const role = roleMap.get(member.props.roleId) ?? {
          id: member.props.roleId,
          key: "unknown",
          nameAr: "غير معروف",
          nameEn: "Unknown",
          permissions: [],
        };
        return toStaffMemberView(member, role);
      }),
      meta: buildPaginationMeta(query.page, DEFAULT_STAFF_PAGE_SIZE, total),
    };
  }
}
