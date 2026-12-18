/**
 * How a reader said we can reach them (spec 09 §3.1): an email address, a phone number, or anything else
 * (an Instagram handle…), kept as typed. Gives the reply links of §2.7.
 */
export type ContactKind = "email" | "phone" | "other";

export type ReplyLinks = { email?: string; whatsapp?: string; call?: string };

const ARABIC_DIGITS = /[٠-٩۰-۹]/g;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const KUWAIT_LOCAL = /^\d{8}$/;
const INTERNATIONAL = /^\+\d{8,15}$/;

/** Arabic-Indic (٠-٩) and Persian (۰-۹) digits become Latin digits. */
export function latinDigits(text: string): string {
  return text.replace(ARABIC_DIGITS, (digit) => {
    const code = digit.charCodeAt(0);
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
  });
}

export type ContactMethod = { value: string; kind: ContactKind };

export function parseContactMethod(input: string): ContactMethod {
  const text = latinDigits(input.trim());
  if (EMAIL.test(text)) return { value: text.toLowerCase(), kind: "email" };
  const compact = text.replace(/[\s\-().]/g, "");
  const digits = compact.startsWith("00") ? `+${compact.slice(2)}` : compact;
  if (KUWAIT_LOCAL.test(digits)) return { value: `+965${digits}`, kind: "phone" };
  if (INTERNATIONAL.test(digits)) return { value: digits, kind: "phone" };
  return { value: text, kind: "other" };
}

/** Email: `mailto:`; phone: WhatsApp and a call; anything else: no link (staff copy it). */
export function replyLinksFor(method: ContactMethod): ReplyLinks {
  if (method.kind === "email") return { email: `mailto:${method.value}` };
  if (method.kind === "phone") return { whatsapp: `https://wa.me/${method.value.slice(1)}`, call: `tel:${method.value}` };
  return {};
}
