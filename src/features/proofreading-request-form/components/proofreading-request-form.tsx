"use client";

import Link from "next/link";
import { useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { createRequestClient, type RequestClient, type SampleRef } from "../lib/request-client";
import { kuwaitToday, readRequestForm } from "../lib/read-form";
import { BookFields, FieldError } from "./book-fields";
import { fieldClass, type RequestFormLabels } from "./labels";
import { SampleField } from "./sample-field";

const noSubscription = () => () => {};

type Status = "idle" | "sending" | "sent" | "failed" | "rate_limited";
const SERVER_FIELDS = ["name", "contact", "bookTitle", "kinds", "wordCount", "deadline", "note"];

/**
 * The proofreading request form (R-WORK-03, F-R16, spec 10 §2.2) on its own page. A few KB of client code:
 * native inputs and validation, plain fetch, the sample uploaded on choosing it.
 */
export function ProofreadingRequestForm({ language, labels }: { language: "ar" | "en"; labels: RequestFormLabels }) {
  const client = useRef<RequestClient | null>(null);
  const sample = useRef<SampleRef | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sampleKey, setSampleKey] = useState(0);
  const [status, setStatus] = useState<Status>("idle");
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  // The deadline's earliest day is read in the browser, after the cached page shell is shown.
  const today = useSyncExternalStore(noSubscription, kuwaitToday, () => undefined);
  const getClient = () => (client.current ??= createRequestClient());
  const chooseSample = (value: SampleRef | null, busy: boolean) => {
    sample.current = value;
    setUploading(busy);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const payload = readRequestForm(new FormData(form), language);
    const found: Record<string, string> = {};
    for (const field of ["name", "contact", "bookTitle"] as const) if (!payload[field]) found[field] = labels.required;
    if (payload.kinds.length === 0) found.kinds = labels.chooseKind;
    setErrors(found);
    if (Object.keys(found).length > 0 || !form.reportValidity() || uploading) return;
    setStatus("sending");
    const outcome = await getClient().send(payload, sample.current);
    if (outcome.kind === "sent") {
      form.reset();
      sample.current = null;
      setStatus("sent");
    } else if (outcome.kind === "invalid") {
      setErrors(Object.fromEntries(outcome.fields.filter((field) => SERVER_FIELDS.includes(field)).map((field) => [field, labels.invalid])));
      setStatus("idle");
    } else if (outcome.kind === "sample_invalid") {
      sample.current = null;
      setSampleKey((key) => key + 1);
      setErrors({ sample: labels.sampleAgain });
      setStatus("idle");
    } else setStatus(outcome.kind);
  };

  if (status === "sent")
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border border-border bg-card p-4">
        <p role="status" className="font-display text-lg font-bold">
          {labels.sent}
        </p>
        <p className="text-muted-foreground">{labels.sentNote}</p>
        <Link href={`/${language}/works`} className="inline-flex min-h-11 items-center font-semibold text-primary">
          {labels.backToWorks}
        </Link>
      </div>
    );

  const sending = status === "sending";
  return (
    <form onSubmit={(event) => void submit(event)} onFocus={() => getClient().prepare()} className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4">
      <noscript>
        <p className="text-muted-foreground">{labels.noScript}</p>
      </noscript>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="request-name" className="font-semibold">
          {labels.name}
        </label>
        <input id="request-name" name="name" autoComplete="name" required maxLength={100} className={fieldClass} {...(errors.name ? { "aria-invalid": true, "aria-describedby": "request-name-error" } : {})} />
        <FieldError errors={errors} field="name" />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="request-contact" className="font-semibold">
          {labels.contact}
        </label>
        <input id="request-contact" name="contact" dir="ltr" inputMode="email" autoComplete="email" placeholder={labels.contactHint} required minLength={3} maxLength={200} className={`${fieldClass} text-start`} {...(errors.contact ? { "aria-invalid": true, "aria-describedby": "request-contact-error" } : {})} />
        <FieldError errors={errors} field="contact" />
      </div>
      <BookFields labels={labels} errors={errors} language={language} today={today} />
      <SampleField key={sampleKey} client={getClient} labels={labels} onChange={chooseSample} />
      <FieldError errors={errors} field="sample" />
      {/* The honeypot: hidden from people and screen readers; bots fill it in. */}
      <div aria-hidden="true" className="absolute -start-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="request-website">Website</label>
        <input id="request-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      {status === "failed" || status === "rate_limited" ? (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {status === "failed" ? labels.failed : labels.rateLimited}
        </p>
      ) : null}
      <button type="submit" disabled={sending || uploading} aria-busy={sending} className="min-h-11 self-start rounded-lg bg-primary px-6 font-semibold text-primary-foreground disabled:opacity-70">
        {sending ? labels.sending : labels.send}
      </button>
    </form>
  );
}
