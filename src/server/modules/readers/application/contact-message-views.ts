import type { ReplyLinks } from "../domain/contact-method";
import type { ContactMessage } from "../domain/contact-message";

export type ContactMessageView = {
  id: string;
  type: string;
  name: string;
  contact: string;
  contactKind: string;
  message: string;
  language: string;
  status: string;
  suspectedSpam: boolean;
  repliedAt: string | null;
  statusChangedAt: string;
  createdAt: string;
  replyLinks: ReplyLinks;
};

export type ContactMessageListItem = Omit<ContactMessageView, "message" | "replyLinks"> & { preview: string };

const PREVIEW_LENGTH = 160;

export function contactMessageView(message: ContactMessage): ContactMessageView {
  const { props } = message;
  return {
    id: props.id,
    type: props.type,
    name: props.name,
    contact: props.contact,
    contactKind: props.contactKind,
    message: props.message,
    language: props.language,
    status: props.status,
    suspectedSpam: props.suspectedSpam,
    repliedAt: props.repliedAt?.toISOString() ?? null,
    statusChangedAt: props.statusChangedAt.toISOString(),
    createdAt: props.createdAt.toISOString(),
    replyLinks: message.replyLinks,
  };
}

export function contactMessageListItem(message: ContactMessage): ContactMessageListItem {
  const view = contactMessageView(message);
  const flat = view.message.replace(/\s+/g, " ").trim();
  return {
    id: view.id,
    type: view.type,
    name: view.name,
    contact: view.contact,
    contactKind: view.contactKind,
    language: view.language,
    status: view.status,
    suspectedSpam: view.suspectedSpam,
    repliedAt: view.repliedAt,
    statusChangedAt: view.statusChangedAt,
    createdAt: view.createdAt,
    preview: flat.length > PREVIEW_LENGTH ? `${flat.slice(0, PREVIEW_LENGTH - 1).trimEnd()}…` : flat,
  };
}
