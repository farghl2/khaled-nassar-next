import type { WorkKind } from "@/shared/vocabulary/works";

/** Every word of the request form, from the `requestForm` locale keys (the page passes them in). */
export type RequestFormLabels = {
  title: string;
  intro: string;
  name: string;
  contact: string;
  contactHint: string;
  bookTitle: string;
  bookLanguage: string;
  languages: Record<"ar" | "en", string>;
  kinds: string;
  kindNames: Record<WorkKind, string>;
  wordCount: string;
  deadline: string;
  note: string;
  optional: string;
  sample: string;
  sampleChoose: string;
  sampleHint: string;
  sampleUploading: string;
  sampleReady: string;
  sampleRemove: string;
  sampleType: string;
  sampleSize: string;
  sampleFailed: string;
  sampleAgain: string;
  required: string;
  chooseKind: string;
  invalid: string;
  send: string;
  sending: string;
  sent: string;
  sentNote: string;
  backToWorks: string;
  failed: string;
  rateLimited: string;
  noScript: string;
};

export const fieldClass = "min-h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-base aria-invalid:border-destructive";
