import type { Permission } from "@/shared/vocabulary/permissions";
import { PERMISSION_CATALOG, catalogEntry } from "./permission-catalog";

/**
 * Rules between permissions (A-USER-04): turning one on turns on what it needs,
 * and turning one off turns off everything that needs it.
 */
export function withRequirements(permissions: Iterable<Permission>): Set<Permission> {
  const result = new Set<Permission>();
  const add = (key: Permission) => {
    if (result.has(key)) return;
    result.add(key);
    for (const required of catalogEntry(key).requires) add(required);
  };
  for (const key of permissions) add(key);
  return result;
}

export function withoutDependents(permissions: Iterable<Permission>, removed: Iterable<Permission>): Set<Permission> {
  const result = new Set(permissions);
  const remove = (key: Permission) => {
    if (!result.delete(key)) return;
    for (const entry of PERMISSION_CATALOG) {
      if (entry.requires.includes(key)) remove(entry.key);
    }
  };
  for (const key of removed) remove(key);
  return result;
}

export function isClosedUnderRequirements(permissions: Iterable<Permission>): boolean {
  const given = new Set(permissions);
  return [...given].every((key) => catalogEntry(key).requires.every((required) => given.has(required)));
}
