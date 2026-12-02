"use client";

import { useEffect, useState } from "react";
import type { ZodError } from "zod";
import { useTranslation } from "react-i18next";
import { apiErrorOf } from "@/shared/lib/api-error";
import { isAxiosError } from "axios";
import type { ApiErrorBody } from "@/shared/contracts/api-envelope";
import { sectionErrorMessage } from "../hooks/section-error-message";

type Field = "nameAr" | "nameEn" | "descriptionAr" | "descriptionEn" | "slug";

/** Errors under each field: from the form's own check, or from the server's fieldErrors (A-FORM-01). */
export function useSectionFieldErrors(serverError: unknown) {
  const { t } = useTranslation();
  const [clientErrors, setClientErrorState] = useState<Partial<Record<Field, string>>>({});

  const setClientErrors = (error: ZodError | null) => {
    if (!error) return setClientErrorState({});
    const next: Partial<Record<Field, string>> = {};
    for (const issue of error.issues) {
      const field = issue.path[0] as Field;
      next[field] = field === "slug" ? t("taxonomy.slug.invalid") : field.startsWith("description") ? t("taxonomy.errors.descriptionLength") : t("taxonomy.errors.nameLength");
    }
    setClientErrorState(next);
  };

  const errors: Partial<Record<Field, string>> = { ...clientErrors };
  if (serverError && isAxiosError<ApiErrorBody>(serverError) && !apiErrorOf(serverError).code?.startsWith("SECTION_ORDER")) {
    const fields = serverError.response?.data?.error?.fieldErrors ?? {};
    for (const field of Object.keys(fields) as Field[]) errors[field] ??= sectionErrorMessage(t, serverError);
  }

  useEffect(() => {
    const first = Object.keys(clientErrors)[0];
    if (first) document.querySelector<HTMLElement>(`[aria-invalid="true"]`)?.focus();
  }, [clientErrors]);

  return { errors, setClientErrors };
}
