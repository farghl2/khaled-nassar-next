import type { StoryFileStatusFilter } from "../services/story-files.service";

/** The name in the dashboard language, falling back to the other one. */
export function fileName(file: { nameAr: string | null; nameEn: string | null }, ui: string): string {
  return (ui === "en" ? file.nameEn || file.nameAr : file.nameAr || file.nameEn) ?? "";
}

export const STATUS_TONE: Record<StoryFileStatusFilter, string> = {
  active: "bg-success-soft text-success",
  draft: "bg-muted text-muted-foreground",
  closed: "bg-warning-soft text-warning",
};

/** Kuwait date of an ISO instant or YYYY-MM-DD day, in the dashboard language. */
export function kuwaitDate(value: string, ui: string): string {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00+03:00`) : new Date(value);
  return new Intl.DateTimeFormat(ui === "en" ? "en-GB" : "ar-KW", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kuwait" }).format(date);
}
