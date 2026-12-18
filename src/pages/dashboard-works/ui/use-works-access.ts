"use client";

import { useCurrentActor } from "@/features/current-actor";

/** Who may open which tab and act on reviews (spec 10 §2.0: worksEdit, reviewsEdit, reviewsShow). */
export function useWorksAccess() {
  const { data: actor } = useCurrentActor();
  const has = (permission: string) => Boolean(actor && (actor.isOwner || actor.permissions.includes(permission)));
  return { ready: Boolean(actor), works: has("worksEdit"), reviews: has("reviewsEdit") || has("reviewsShow"), reviewsEdit: has("reviewsEdit"), reviewsShow: has("reviewsShow") };
}
