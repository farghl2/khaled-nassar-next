import type { Permission } from "@/shared/vocabulary/permissions";
import { ForbiddenError, PermissionDeniedError } from "@/server/platform/errors/application-errors";

/**
 * The signed-in staff member making a request, with the permissions of their role.
 * Every route gets one from an ActorResolver and checks it here; the dashboard only hides (A-USER-05).
 */
export type Actor = {
  id: string;
  name: string;
  email: string;
  roleKey: string;
  roleName: { ar: string; en: string };
  isOwner: boolean;
  permissions: ReadonlySet<Permission>;
  dashboardLanguage: "ar" | "en";
};

export function can(actor: Actor, permission: Permission): boolean {
  return actor.permissions.has(permission);
}

export function requirePermission(actor: Actor, permission: Permission): void {
  if (!can(actor, permission)) throw new PermissionDeniedError(permission);
}

/** For routes several roles may use, e.g. reading tags needs any of taxonomy, draft or viewContent. */
export function requireAnyPermission(actor: Actor, permissions: readonly Permission[]): void {
  if (!permissions.some((permission) => can(actor, permission))) throw new PermissionDeniedError(permissions.join(" | "));
}

/** Creating accounts and resetting passwords belong to the owner alone (A-USER-01). */
export function requireOwner(actor: Actor): void {
  if (!actor.isOwner) throw new ForbiddenError("OWNER_ONLY", "Only the owner can do this");
}
