"use client";

import { useCurrentActor } from "@/features/current-actor";

/** Pointing or hiding the breaking banner from live coverage also needs `breaking` (spec 06 §5). */
export function useBannerPermission(): boolean {
  const { data: actor } = useCurrentActor();
  return Boolean(actor && (actor.isOwner || actor.permissions.includes("breaking")));
}
