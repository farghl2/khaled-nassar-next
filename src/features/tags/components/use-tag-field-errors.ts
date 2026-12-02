"use client";

import { useEffect, useState } from "react";
import { isAxiosError } from "axios";
import type { ZodError } from "zod";
import { useTranslation } from "react-i18next";
import type { ApiErrorBody } from "@/shared/contracts/api-envelope";
import { tagErrorMessage } from "../hooks/tag-error-message";

type Field = "nameAr" | "nameEn" | "slug" | "wikidataId" | "kind";

/** Errors under each field, from the form's own check or the server's fieldErrors (A-FORM-01). */
export function useTagFieldErrors(serverError: unknown) {
  const { t } = useTranslation();
  const [clientErrors, setClientErrorState] = useState<Partial<Record<Field, string>>>({});

  const setClientErrors = (error: ZodError | null) => {
    if (!error) return setClientErrorState({});
    const next: Partial<Record<Field, string>> = {};
    for (const issue of error.issues) {
      const field = issue.path[0] as Field;
      next[field] = field === "slug" ? t("taxonomy.slug.invalid") : field === "wikidataId" ? t("taxonomy.errors.invalidWikidata") : t("taxonomy.errors.tagNameLength");
    }
    setClientErrorState(next);
  };

  const errors: Partial<Record<Field, string>> = { ...clientErrors };
  if (serverError && isAxiosError<ApiErrorBody>(serverError)) {
    const fields = serverError.response?.data?.error?.fieldErrors ?? {};
    for (const field of Object.keys(fields) as Field[]) errors[field] ??= tagErrorMessage(t, serverError);
  }

  useEffect(() => {
    if (Object.keys(clientErrors).length > 0) document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [clientErrors]);

  return { errors, setClientErrors };
}
