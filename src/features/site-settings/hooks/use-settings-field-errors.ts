"use client";

import { useEffect } from "react";
import { isAxiosError } from "axios";
import { useTranslation } from "react-i18next";
import type { ApiErrorBody } from "@/shared/contracts/api-envelope";

const REASONS = ["required", "too_long", "low_contrast", "placeholder", "not_found", "not_usable", "invalid", "invalid_years", "host_not_allowed", "taken", "reserved"] as const;
type Reason = (typeof REASONS)[number];
const isReason = (value: string): value is Reason => (REASONS as readonly string[]).includes(value);

/** One message per field from the client check or the server's fieldErrors; the first invalid field gets focus (A-FORM-01). */
export function useSettingsFieldErrors(error: unknown, clientErrors: Record<string, Reason>): Record<string, string> {
  const { t } = useTranslation();
  const errors: Record<string, string> = {};
  for (const [field, reason] of Object.entries(clientErrors)) errors[field] = t(`settings.fieldErrors.${reason}`);
  if (error && isAxiosError<ApiErrorBody>(error)) {
    for (const [field, reasons] of Object.entries(error.response?.data?.error?.fieldErrors ?? {})) {
      const reason = reasons[0] ?? "";
      errors[field] ??= t(`settings.fieldErrors.${isReason(reason) ? reason : "invalid"}`);
    }
  }
  const first = Object.keys(errors)[0];
  useEffect(() => {
    if (first) document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [first, error]);
  return errors;
}

export type { Reason as SettingsFieldReason };

/** Client check of a value against its zod schema: the first problem per top-level field. */
export function clientFieldErrors(issues: readonly { path: PropertyKey[]; code: string }[]): Record<string, Reason> {
  const errors: Record<string, Reason> = {};
  for (const issue of issues) {
    const field = String(issue.path[0] ?? "");
    if (!field || errors[field]) continue;
    errors[field] = issue.code === "too_small" ? "required" : issue.code === "too_big" ? "too_long" : "invalid";
  }
  return errors;
}
