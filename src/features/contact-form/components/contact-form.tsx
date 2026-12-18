"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { createContactClient, type ContactClient, type ContactPayload } from "../lib/contact-client";
import { clearDraft, loadDraft, saveDraft } from "../lib/draft";

type MessageType = ContactPayload["type"];
const TYPES: readonly MessageType[] = ["general", "tip", "data_deletion"];

export type ContactFormLabels = {
  title: string;
  name: string;
  contact: string;
  contactHint: string;
  type: string;
  types: Record<MessageType, string>;
  message: string;
  send: string;
  sending: string;
  required: string;
  tooShort: string;
  sent: string;
  sendAnother: string;
  failed: string;
  rateLimited: string;
  noScript: string;
};

type Status = "idle" | "sending" | "sent" | "failed" | "rate_limited";
type Field = "name" | "contact" | "message";

const isType = (value: string | null): value is MessageType => TYPES.includes(value as MessageType);
const storage = () => (typeof window === "undefined" ? undefined : window.localStorage);
const fieldClass = "min-h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-base aria-invalid:border-destructive";

/**
 * The contact form (R-PAGE-04, F-R09, spec 09 §8): under the contact page's text and in the About page's
 * contact section. A few KB of client code (§2.14): native validation, plain fetch, labels as props.
 * `?type=data_deletion` preselects the type (the privacy page links there).
 */
export function ContactForm({ language, labels }: { language: "ar" | "en"; labels: ContactFormLabels }) {
  const client = useRef<ContactClient | null>(null);
  const [type, setType] = useState<MessageType>("general");
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [restored, setRestored] = useState(false);

  // Device storage and the URL exist only in the browser: read them after the first render.
  // (A timer, as in save-state.tsx: state isn't set synchronously inside the effect.)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const draft = loadDraft(storage());
      const fromUrl = new URLSearchParams(window.location.search).get("type");
      setName(draft.name);
      setContact(draft.contact);
      setMessage(draft.message);
      setType(isType(fromUrl) ? fromUrl : isType(draft.type) ? draft.type : "general");
      setRestored(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    // Not before the draft is read back, or the empty first render would wipe it.
    if (restored && status !== "sent") saveDraft(storage(), { name, contact, message, type });
  }, [name, contact, message, type, status, restored]);

  const prepare = () => {
    client.current ??= createContactClient();
    client.current.prepare();
  };

  const check = (): Partial<Record<Field, string>> => {
    const found: Partial<Record<Field, string>> = {};
    if (!name.trim()) found.name = labels.required;
    if (contact.trim().length < 3) found.contact = contact.trim() ? labels.tooShort : labels.required;
    if (message.trim().length < 10) found.message = message.trim() ? labels.tooShort : labels.required;
    return found;
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found = check();
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    prepare();
    setStatus("sending");
    const outcome = await client.current!.send({ type, name: name.trim(), contact: contact.trim(), message: message.trim(), language, website });
    if (outcome.kind === "sent") {
      clearDraft(storage());
      setName("");
      setContact("");
      setMessage("");
      setStatus("sent");
    } else if (outcome.kind === "invalid") {
      setErrors(Object.fromEntries(outcome.fields.filter((field): field is Field => ["name", "contact", "message"].includes(field)).map((field) => [field, labels.tooShort])));
      setStatus("idle");
    } else setStatus(outcome.kind);
  };

  if (status === "sent")
    return (
      <section aria-labelledby="contact-form-title" className="flex flex-col items-start gap-3 rounded-lg border border-border bg-card p-4">
        <h2 id="contact-form-title" className="font-display text-lg font-bold">
          {labels.title}
        </h2>
        <p role="status" className="font-semibold">
          {labels.sent}
        </p>
        <button type="button" className="min-h-11 rounded-lg border px-4 font-semibold hover:bg-muted" onClick={() => setStatus("idle")}>
          {labels.sendAnother}
        </button>
      </section>
    );

  const sending = status === "sending";
  const error = (field: Field) =>
    errors[field] ? (
      <p id={`contact-${field}-error`} className="text-sm text-destructive">
        {errors[field]}
      </p>
    ) : null;
  const described = (field: Field) => (errors[field] ? { "aria-invalid": true, "aria-describedby": `contact-${field}-error` } : {});

  return (
    <section aria-labelledby="contact-form-title" className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4">
      <h2 id="contact-form-title" className="font-display text-lg font-bold">
        {labels.title}
      </h2>
      <noscript>
        <p className="text-muted-foreground">{labels.noScript}</p>
      </noscript>
      <form noValidate onSubmit={(event) => void submit(event)} onFocus={prepare} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="contact-name" className="font-semibold">
            {labels.name}
          </label>
          <input id="contact-name" name="name" autoComplete="name" required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} className={fieldClass} {...described("name")} />
          {error("name")}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="contact-contact" className="font-semibold">
            {labels.contact}
          </label>
          <input
            id="contact-contact"
            name="contact"
            dir="ltr"
            inputMode="email"
            autoComplete="email"
            placeholder={labels.contactHint}
            required
            maxLength={200}
            value={contact}
            onChange={(event) => setContact(event.target.value)}
            className={`${fieldClass} text-start`}
            {...described("contact")}
          />
          {error("contact")}
        </div>
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 font-semibold">{labels.type}</legend>
          <select aria-label={labels.type} value={type} onChange={(event) => isType(event.target.value) && setType(event.target.value)} className={`${fieldClass} sm:hidden`}>
            {TYPES.map((value) => (
              <option key={value} value={value}>
                {labels.types[value]}
              </option>
            ))}
          </select>
          <div className="hidden overflow-hidden rounded-lg border border-border sm:flex">
            {TYPES.map((value) => (
              <label key={value} className="flex min-h-11 flex-1 cursor-pointer items-center justify-center border-e border-border px-3 text-sm font-semibold last:border-e-0 has-checked:bg-primary-soft has-checked:text-primary">
                <input type="radio" name="contact-type" value={value} checked={type === value} onChange={() => setType(value)} className="sr-only" />
                {labels.types[value]}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="contact-message" className="font-semibold">
            {labels.message}
          </label>
          <textarea id="contact-message" name="message" required minLength={10} maxLength={5000} rows={5} value={message} onChange={(event) => setMessage(event.target.value)} className={fieldClass} {...described("message")} />
          {error("message")}
        </div>
        {/* The honeypot: hidden from people and screen readers; bots fill it in. */}
        <div aria-hidden="true" className="absolute -start-[9999px] h-px w-px overflow-hidden">
          <label htmlFor="contact-website">Website</label>
          <input id="contact-website" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
        </div>
        {status === "failed" || status === "rate_limited" ? (
          <p role="alert" className="text-sm font-semibold text-destructive">
            {status === "failed" ? labels.failed : labels.rateLimited}
          </p>
        ) : null}
        <button type="submit" disabled={sending} aria-busy={sending} className="min-h-11 self-start rounded-lg bg-primary px-6 font-semibold text-primary-foreground disabled:opacity-70">
          {sending ? labels.sending : labels.send}
        </button>
      </form>
    </section>
  );
}
