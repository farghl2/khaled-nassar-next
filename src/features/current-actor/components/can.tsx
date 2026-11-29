"use client";

import type { ReactNode } from "react";
import type { Permission } from "@/shared/vocabulary/permissions";
import { useCurrentActor } from "../hooks/use-current-actor";

interface CanProps {
  permission: Permission;
  children: ReactNode;
  fallback?: ReactNode;
}

/** Renders children only when the signed-in staff member holds the given permission. */
export function Can({ permission, children, fallback = null }: CanProps) {
  const { data: actor } = useCurrentActor();
  if (!actor) return fallback;
  if (actor.isOwner || actor.permissions.includes(permission)) return children;
  return fallback;
}
