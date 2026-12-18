"use client";

import { useEffect } from "react";
import { isAxiosError } from "axios";
import { useTranslation } from "react-i18next";
import type { ApiErrorBody } from "@/shared/contracts/api-envelope";
import { apiErrorOf } from "@/shared/lib/api-error";

const REASONS = ["required", "too_long", "too_short", "invalid", "needs_visible"] as const;
type Reason = (typeof REASONS)[number];

/** A refused change in words (spec 10 §5 error codes). */
export function useWorksErrorMessage() {
  const { t } = useTranslation();
  return (error: unknown) => {
    const code = apiErrorOf(error).code;
    if (code === "REVIEW_NEEDS_PERMISSION") return t("worksAdmin.errors.needsPermission");
    if (code === "ORDER_MISMATCH") return t("worksAdmin.errors.order");
    if (code === "WORK_NOT_FOUND" || code === "REVIEW_NOT_FOUND") return t("worksAdmin.errors.notFound");
    if (code === "PERMISSION_DENIED") return t("worksAdmin.errors.permission");
    return t("errors.generic");
  };
}

/** Errors under each field from the server's fieldErrors ("title.ar" → title-ar); the first invalid field gets focus. */
export function useWorksFieldErrors(error: unknown): Record<string, string> {
  const { t } = useTranslation();
  const errors: Record<string, string> = {};
  if (error && isAxiosError<ApiErrorBody>(error)) {
    const body = error.response?.data?.error;
    for (const [field, reasons] of Object.entries(body?.fieldErrors ?? {})) {
      const reason = (REASONS as readonly string[]).includes(reasons[0] ?? "") ? (reasons[0] as Reason) : "invalid";
      errors[field.replace(".", "-")] = field === "hasPermission" ? t("worksAdmin.errors.needsPermission") : t(`worksAdmin.fieldErrors.${reason}`);
    }
  }
  const first = Object.keys(errors)[0];
  useEffect(() => {
    if (first) document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [first, error]);
  return errors;
}
