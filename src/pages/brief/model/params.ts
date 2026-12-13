import "server-only";
import { notFound } from "next/navigation";
import { isLanguage, type Language } from "@/shared/config/languages";

export type BriefParams = Promise<{ language: string }>;
export type BriefDayParams = Promise<{ language: string; date: string }>;
export type BriefSearch = Promise<Record<string, string | string[] | undefined>>;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function languageOrNotFound(raw: string): Language {
  if (!isLanguage(raw)) notFound();
  return raw;
}

/** `2026-12-02`: the shape of a brief day; the brief module checks that it is a real day in range. */
export const looksLikeDay = (value: string) => DAY.test(value);

/** `?page=3`: a positive whole number, at most 20, else 1. */
export function archivePage(search: Record<string, string | string[] | undefined>): number {
  const raw = search.page;
  const value = Math.trunc(Number(Array.isArray(raw) ? raw[0] : raw));
  return Number.isFinite(value) && value > 0 ? Math.min(value, 20) : 1;
}
