import type { AuditLog } from "@/server/platform/audit/audit-log.port";
import { requirePermission, type Actor } from "@/server/platform/permissions/actor";
import { RoleNotFoundError } from "../domain/access-errors";
import type { RoleRepository } from "./ports/role-repository.port";

/** Deletes a non-owner role that has no assigned members (spec 01 §4). */
export class DeleteRole {
  constructor(
    private readonly roles: RoleRepository,
    private readonly audit: AuditLog,
  ) {}

  async execute(actor: Actor, id: string): Promise<void> {
    requirePermission(actor, "people");

    const existing = await this.roles.findById(id);
    if (!existing) throw new RoleNotFoundError();
    existing.assertDeletable();

    await this.roles.delete(id);
    await this.audit.record({
      actorId: actor.id,
      action: "role_deleted",
      entityType: "role",
      entityId: id,
      details: { key: existing.props.key },
    });
  }
}
