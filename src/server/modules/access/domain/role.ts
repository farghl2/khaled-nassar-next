import type { Permission } from "@/shared/vocabulary/permissions";
import { OwnerProtectedError, RoleInUseError } from "./access-errors";
import { withRequirements, withoutDependents } from "./permission-set";

export type RoleProps = {
  id: string;
  key: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  isSystem: boolean;
  isFixed: boolean;
  memberCount: number;
  permissions: Permission[];
};

/** Builds a `role-<slug>` key from an English role name. */
export function buildRoleKey(nameEn: string): string {
  const slug = nameEn
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `role-${slug || "custom"}`;
}

/**
 * Applies permission additions (with requirements) and removals (cascading to dependents).
 */
export function resolveUpdatedPermissions(
  current: readonly Permission[],
  next: readonly Permission[],
): Permission[] {
  const nextSet = new Set(next);
  const removed = current.filter((key) => !nextSet.has(key));
  const afterRemovals = withoutDependents(new Set([...nextSet, ...removed]), removed);
  return [...withRequirements(afterRemovals)];
}

export class Role {
  constructor(public readonly props: RoleProps) {}

  get id(): string {
    return this.props.id;
  }

  get isOwner(): boolean {
    return this.props.isFixed || this.props.key === "owner";
  }

  static createCustom(input: {
    id: string;
    key: string;
    nameAr: string;
    nameEn: string;
    descriptionAr: string | null;
    descriptionEn: string | null;
    permissions: readonly Permission[];
  }): Role {
    return new Role({
      id: input.id,
      key: input.key,
      nameAr: input.nameAr,
      nameEn: input.nameEn,
      descriptionAr: input.descriptionAr,
      descriptionEn: input.descriptionEn,
      isSystem: false,
      isFixed: false,
      memberCount: 0,
      permissions: [...withRequirements(input.permissions)],
    });
  }

  assertEditable(): void {
    if (this.isOwner) throw new OwnerProtectedError("The owner role cannot be edited");
  }

  assertCopyable(): void {
    if (this.isOwner) throw new OwnerProtectedError("The owner role cannot be copied");
  }

  assertDeletable(): void {
    if (this.isOwner) throw new OwnerProtectedError("The owner role cannot be deleted");
    if (this.props.memberCount > 0) throw new RoleInUseError();
  }
}
