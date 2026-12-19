import { PROOFREADING_REQUEST_LIMITS, SAMPLE_CONTENT_TYPES } from "@/shared/vocabulary/works";

type SampleContentType = (typeof SAMPLE_CONTENT_TYPES)[number];

/** The extensions the picker offers; some systems hand Word files over with no type, so the name decides. */
const TYPE_BY_EXTENSION: Record<string, SampleContentType> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

/** What the file input's `accept` lists: extensions first so every picker filters on them. */
export const SAMPLE_ACCEPT = [...Object.keys(TYPE_BY_EXTENSION).map((extension) => `.${extension}`), ...SAMPLE_CONTENT_TYPES].join(",");

/** The sample's content type, from the browser's type or else the file name; null when it isn't PDF or Word. */
export function sampleContentType(file: Pick<File, "name" | "type">): SampleContentType | null {
  if ((SAMPLE_CONTENT_TYPES as readonly string[]).includes(file.type)) return file.type as SampleContentType;
  const extension = file.name.toLowerCase().split(".").pop() ?? "";
  return file.name.includes(".") ? (TYPE_BY_EXTENSION[extension] ?? null) : null;
}

export type SampleCheck = { ok: true; contentType: SampleContentType } | { ok: false; problem: "type" | "size" };

/** Checks the chosen file before anything is uploaded, so the reader hears at once what's wrong. */
export function checkSample(file: Pick<File, "name" | "type" | "size">): SampleCheck {
  const contentType = sampleContentType(file);
  if (!contentType) return { ok: false, problem: "type" };
  if (file.size > PROOFREADING_REQUEST_LIMITS.sampleBytes) return { ok: false, problem: "size" };
  return { ok: true, contentType };
}

/** Puts the file's name into a label that holds `{name}`. */
export function withFileName(label: string, name: string): string {
  return label.replace("{name}", name);
}
