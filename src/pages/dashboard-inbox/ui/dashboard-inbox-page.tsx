"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { NoAccessScreen, useCurrentActor } from "@/features/current-actor";

const INBOX_PERMISSIONS = ["messages", "questions", "requests"] as const;

/** /dashboard/inbox: goes to the first tab the actor can see (Messages, then Requests), else "no access". */
export function DashboardInboxPage() {
  const router = useRouter();
  const { data: actor } = useCurrentActor();
  const allowed = Boolean(actor && (actor.isOwner || INBOX_PERMISSIONS.some((permission) => actor.permissions.includes(permission))));
  const can = (permission: string) => Boolean(actor && (actor.isOwner || actor.permissions.includes(permission)));
  const target = can("messages") ? "/dashboard/inbox/messages" : can("requests") ? "/dashboard/inbox/requests" : null;
  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);
  if (!actor || target) return null;
  return allowed ? null : <NoAccessScreen />;
}
