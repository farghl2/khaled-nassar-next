import "server-only";
import { notFound } from "next/navigation";
import { isLanguage, type Language } from "@/shared/config/languages";

export type FilesParams = Promise<{ language: string }>;
export type FileParams = Promise<{ language: string; slug: string }>;
export type FileSearch = Promise<Record<string, string | string[] | undefined>>;

export function languageOrNotFound(raw: string): Language {
  if (!isLanguage(raw)) notFound();
  return raw;
}

/** `?closed=2`, `?page=3`: a positive whole number, at most 20, else 1. */
export function pageParam(search: Record<string, string | string[] | undefined>, name: string): number {
  const raw = search[name];
  const value = Math.trunc(Number(Array.isArray(raw) ? raw[0] : raw));
  return Number.isFinite(value) && value > 0 ? Math.min(value, 20) : 1;
}
