import { HmacKeyedSigner } from "@/server/platform/crypto/keyed-signer";
import type { Actor } from "@/server/platform/permissions/actor";
import { PublicFormGuard } from "@/server/platform/public-forms";
import { InMemoryRateLimiter, MovableClock, PassThroughTransactionRunner, RecordingAuditLog, SequentialIds } from "@/server/platform/testing/fakes";
import type { Permission } from "@/shared/vocabulary/permissions";
import { ContactMessage, type ContactMessageType } from "../../domain/contact-message";
import { InMemoryContactMessages, RecordingStaffAlerts } from "./fakes/in-memory-contact-messages";

export function actorWith(permissions: Permission[], isOwner = false): Actor {
  return { id: "staff-1", name: "Staff", email: "staff@example.com", roleKey: "editor", roleName: { ar: "محرر", en: "Editor" }, isOwner, permissions: new Set(permissions), dashboardLanguage: "ar" };
}

export const owner = actorWith([], true);

/** Everything a readers use case needs, in memory, at a clock tests can move. */
export function readersKit(start = new Date("2026-12-18T10:00:00Z")) {
  const clock = new MovableClock(start);
  const limiter = new InMemoryRateLimiter(clock);
  const guard = new PublicFormGuard(limiter, new HmacKeyedSigner(Buffer.alloc(32, 1)), new HmacKeyedSigner(Buffer.alloc(32, 2)), clock);
  return {
    clock,
    limiter,
    guard,
    messages: new InMemoryContactMessages(),
    alerts: new RecordingStaffAlerts(),
    audit: new RecordingAuditLog(),
    tx: new PassThroughTransactionRunner(),
    ids: new SequentialIds(),
  };
}

let counter = 0;

/** A saved message, received at `at`. */
export async function seedMessage(
  messages: InMemoryContactMessages,
  input: Partial<{ id: string; type: ContactMessageType; name: string; contact: string; message: string; suspectedSpam: boolean; at: Date }> = {},
): Promise<ContactMessage> {
  counter += 1;
  const message = ContactMessage.receive({
    id: input.id ?? `00000000-0000-7000-8000-9${String(counter).padStart(11, "0")}`,
    type: input.type ?? "general",
    name: input.name ?? "سارة",
    contact: input.contact ?? "reader@example.com",
    message: input.message ?? "رسالة تجريبية طويلة كفاية",
    language: "ar",
    suspectedSpam: input.suspectedSpam ?? false,
    now: input.at ?? new Date("2026-12-18T09:00:00Z"),
  });
  await messages.save(message);
  return message;
}
