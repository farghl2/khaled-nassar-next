"use client";

import { useEffect, useRef } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, Save } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { useErrorStore } from "@/shared/stores/error.store";
import { createMediaDetailsSchema, type MediaDetailsFormValues } from "../schemas/media-details.schema";
import type { MediaBucket, MediaKind } from "../types/media.types";

interface MediaDetailsFormProps {
  bucket: MediaBucket;
  kind: MediaKind;
  initialValues?: MediaDetailsFormValues;
  isSubmitting?: boolean;
  submitLabel?: string;
  onSubmit: (values: MediaDetailsFormValues) => void;
  onChange?: (values: MediaDetailsFormValues) => void;
  hideSubmitButton?: boolean;
}

export function MediaDetailsForm({
  bucket,
  kind,
  initialValues,
  isSubmitting = false,
  submitLabel,
  onSubmit,
  onChange,
  hideSubmitButton = false,
}: MediaDetailsFormProps) {
  const { t } = useTranslation();
  const serverFieldErrors = useErrorStore((s) => s.latestError?.fieldErrors);
  const creditRequired = bucket === "public" && kind === "image";

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<MediaDetailsFormValues>({
    resolver: zodResolver(createMediaDetailsSchema(bucket, kind)),
    defaultValues: {
      altAr: initialValues?.altAr ?? "",
      altEn: initialValues?.altEn ?? "",
      captionAr: initialValues?.captionAr ?? "",
      captionEn: initialValues?.captionEn ?? "",
      credit: initialValues?.credit ?? "",
      sourceUrl: initialValues?.sourceUrl ?? "",
      license: initialValues?.license ?? "",
    },
  });

  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const isFirstRender = useRef(true);
  const watched = useWatch({ control });
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    onChangeRef.current?.(watched);
  }, [watched]);

  const missingBothAlt = kind === "image" && !watched.altAr?.trim() && !watched.altEn?.trim();
  const creditError =
    errors.credit?.message === "MEDIA_CREDIT_REQUIRED"
      ? t("media.fields.creditRequiredError")
      : errors.credit?.message ?? serverFieldErrors?.credit?.[0];

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
      {missingBothAlt ? (
        <div className="flex items-start gap-2 rounded-md border border-border bg-warning-soft p-3 text-xs text-warning">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{t("media.fields.altWarning")}</span>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="altAr">{t("media.fields.altAr")}</Label>
          <Input id="altAr" {...register("altAr")} placeholder={t("media.fields.placeholders.altAr")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="altEn">{t("media.fields.altEn")}</Label>
          <Input id="altEn" {...register("altEn")} placeholder={t("media.fields.placeholders.altEn")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="captionAr">{t("media.fields.captionAr")}</Label>
          <Textarea id="captionAr" rows={2} {...register("captionAr")} placeholder={t("media.fields.placeholders.captionAr")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="captionEn">{t("media.fields.captionEn")}</Label>
          <Textarea id="captionEn" rows={2} {...register("captionEn")} placeholder={t("media.fields.placeholders.captionEn")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="credit">{creditRequired ? t("media.fields.credit") : t("media.fields.creditOptional")}</Label>
          <Input id="credit" {...register("credit")} placeholder={t("media.fields.placeholders.credit")} />
          {creditError ? <p className="text-xs text-destructive">{creditError}</p> : null}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="sourceUrl">{t("media.fields.sourceUrl")}</Label>
          <Input id="sourceUrl" className="ltr" {...register("sourceUrl")} placeholder={t("media.fields.placeholders.sourceUrl")} />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="license">{t("media.fields.license")}</Label>
          <Input id="license" {...register("license")} placeholder={t("media.fields.placeholders.license")} />
        </div>
      </div>

      {!hideSubmitButton ? (
        <div data-action-bar className="sticky bottom-(--dashboard-bottom-bar) z-10 -mx-4 flex justify-end border-t border-border bg-background/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
          <Button type="submit" disabled={isSubmitting}>
            <Save className="size-4" aria-hidden />
            {isSubmitting ? t("media.actions.saving") : (submitLabel ?? t("media.actions.save"))}
          </Button>
        </div>
      ) : null}
    </form>
  );
}
