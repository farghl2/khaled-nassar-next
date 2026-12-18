"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { NoAccessScreen, useCurrentActor } from "@/features/current-actor";

const INBOX_PERMISSIONS = ["messages", "questions", "requests"] as const;

/** /dashboard/inbox: goes to the first tab the actor can see (phase 1 has Messages), else "no access". */
export function DashboardInboxPage() {
  const router = useRouter();
  const { data: actor } = useCurrentActor();
  const allowed = Boolean(actor && (actor.isOwner || INBOX_PERMISSIONS.some((permission) => actor.permissions.includes(permission))));
  const messages = Boolean(actor && (actor.isOwner || actor.permissions.includes("messages")));
  useEffect(() => {
    if (messages) router.replace("/dashboard/inbox/messages");
  }, [messages, router]);
  if (!actor || messages) return null;
  return allowed ? null : <NoAccessScreen />;
}
