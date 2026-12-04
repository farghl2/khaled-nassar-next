"use client";

import { useEffect } from "react";
import { isAxiosError } from "axios";
import { useTranslation } from "react-i18next";
import type { ApiErrorBody } from "@/shared/contracts/api-envelope";
import { storyFileErrorMessage } from "./story-file-error-message";

const REASON_LIST = ["required", "length", "future", "invalid", "linked"] as const;
const REASONS = new Set<string>(REASON_LIST);

/** Errors under each field from the server's fieldErrors; the first invalid field gets focus (A-FORM-01). */
export function useFieldErrors(error: unknown): Record<string, string> {
  const { t } = useTranslation();
  const errors: Record<string, string> = {};
  if (error && isAxiosError<ApiErrorBody>(error)) {
    const body = error.response?.data?.error;
    for (const [field, reasons] of Object.entries(body?.fieldErrors ?? {})) {
      const reason = reasons[0] ?? "";
      if (field === "slug") errors[field] = storyFileErrorMessage(t, error);
      else if (field === "supportingArticleId") errors[field] = t("storyFiles.errors.SUPPORTING_ARTICLE_NOT_USABLE");
      else errors[field] = REASONS.has(reason) ? t(`storyFiles.fieldErrors.${reason as (typeof REASON_LIST)[number]}`) : t("storyFiles.fieldErrors.invalid");
    }
    if (body?.code === "STORY_FILE_SLUG_TAKEN" || body?.code === "STORY_FILE_SLUG_RESERVED") errors.slug = storyFileErrorMessage(t, error);
  }
  const first = Object.keys(errors)[0];
  useEffect(() => {
    if (first) document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [first, error]);
  return errors;
}
