import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import type { StaffPaginationMetaDto, StaffSignInEntryDto } from "@/shared/contracts/staff.contract";
import { StaffNotFoundError } from "../domain/access-errors";
import type { SessionRepository } from "./ports/session-repository.port";
import type { StaffRepository } from "./ports/staff-repository.port";
import { buildPaginationMeta, DEFAULT_STAFF_PAGE_SIZE } from "./staff-member-view";

/** Lists a staff member's sign-in history (active, expired, and revoked sessions). */
export class GetStaffSignIns {
  constructor(
    private readonly staff: StaffRepository,
    private readonly sessions: SessionRepository,
  ) {}

  async execute(actor: Actor, staffId: string, page: number): Promise<{ items: StaffSignInEntryDto[]; meta: StaffPaginationMetaDto }> {
    requirePermission(actor, "people");

    const member = await this.staff.findById(staffId);
    if (!member) throw new StaffNotFoundError();

    const { items, total } = await this.sessions.listAllForUser(staffId, page, DEFAULT_STAFF_PAGE_SIZE);
    return {
      items: items.map((session) => ({
        id: session.id,
        device: session.props.device,
        country: session.props.country,
        createdAt: session.props.createdAt.toISOString(),
        lastSeenAt: session.props.lastSeenAt.toISOString(),
        revokedAt: session.props.revokedAt ? session.props.revokedAt.toISOString() : null,
        expiresAt: session.props.expiresAt.toISOString(),
      })),
      meta: buildPaginationMeta(page, DEFAULT_STAFF_PAGE_SIZE, total),
    };
  }
}
