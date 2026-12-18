import type { ContactMessageType } from "../../domain/contact-message";

/**
 * Tells staff a new inbox item arrived (spec 09 §2.3, §7). No email provider is chosen yet, so the adapter
 * does nothing and the dashboard badge is the alert; an email adapter replaces it later.
 */
export interface StaffAlerts {
  newContactMessage(input: { id: string; type: ContactMessageType }): Promise<void>;
}
