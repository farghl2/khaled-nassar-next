import type { ClockPort } from "@/server/platform/clock/clock.port";
import type { IdGenerator } from "@/server/platform/ids/id-generator.port";
import { looksLikeSpam, type PublicClient, type PublicFormGuard } from "@/server/platform/public-forms";
import { ContactMessage, type ContactMessageType, type ReaderLanguage } from "../domain/contact-message";
import type { ContactMessageRepository } from "../domain/contact-message-repository";
import type { StaffAlerts } from "./ports/staff-alerts";

export type SendContactMessageInput = {
  type: ContactMessageType;
  name: string;
  contact: string;
  message: string;
  language: ReaderLanguage;
  ticket: string;
  /** The honeypot field. */
  website: string;
  client: PublicClient;
};

/** The same answer whether the message was saved or silently dropped (F-R09). */
export type SendContactMessageResult = { received: true };

/**
 * POST /api/public/contact-messages (R-PAGE-04, F-R09, spec 09 §4). The route runs `limit` first (check 3),
 * then validates the body (check 4), then calls `execute` for the rest of §3.6 and the save.
 */
export class SendContactMessage {
  constructor(
    private readonly guard: PublicFormGuard,
    private readonly messages: ContactMessageRepository,
    private readonly alerts: StaffAlerts,
    private readonly clock: ClockPort,
    private readonly ids: IdGenerator,
  ) {}

  limit(client: PublicClient): Promise<void> {
    return this.guard.limit("contact", client);
  }

  async execute(input: SendContactMessageInput): Promise<SendContactMessageResult> {
    const verdict = await this.guard.check({
      form: "contact",
      client: input.client,
      ticket: input.ticket,
      honeypot: input.website,
      duplicateText: [input.contact, input.message],
    });
    if (verdict.kind === "silent_drop") return { received: true };

    const suspectedSpam = looksLikeSpam(input.message, input.language);
    const message = ContactMessage.receive({
      id: this.ids.newId(),
      type: input.type,
      name: input.name,
      contact: input.contact,
      message: input.message,
      language: input.language,
      suspectedSpam,
      now: this.clock.now(),
    });
    await this.messages.save(message);
    if (!suspectedSpam) {
      try {
        await this.alerts.newContactMessage({ id: message.id, type: message.props.type });
      } catch (error) {
        // The message is saved and the dashboard badge shows it; a failed alert must not fail the reader.
        console.error("Staff alert for a new contact message failed", error);
      }
    }
    return { received: true };
  }
}
