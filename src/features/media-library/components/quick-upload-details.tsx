"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ImageUp, RotateCcw } from "lucide-react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { createMediaDetailsSchema, type MediaDetailsFormValues } from "../schemas/media-details.schema";

interface QuickUploadDetailsProps {
  initialValues: MediaDetailsFormValues;
  onSubmit: (values: MediaDetailsFormValues) => void;
  onChooseAnother: () => void;
}

const FIELDS = [
  { name: "credit", ltr: false },
  { name: "altAr", ltr: false },
  { name: "altEn", ltr: true },
  { name: "sourceUrl", ltr: true },
] as const;

/** The few details a new image needs before it goes up: the credit (required for public images) and alt text. */
export function QuickUploadDetails({ initialValues, onSubmit, onChooseAnother }: QuickUploadDetailsProps) {
  const { t } = useTranslation();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<MediaDetailsFormValues>({
    resolver: zodResolver(createMediaDetailsSchema("public", "image")),
    defaultValues: { credit: initialValues.credit ?? "", altAr: initialValues.altAr ?? "", altEn: initialValues.altEn ?? "", sourceUrl: initialValues.sourceUrl ?? "" },
  });
  const creditError = errors.credit ? t("media.fields.creditRequiredError") : undefined;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
      <p className="text-sm text-muted-foreground">{t("media.quickUpload.detailsHint")}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {FIELDS.map(({ name, ltr }) => (
          <div key={name} className="space-y-1.5">
            <Label htmlFor={`quick-${name}`}>{t(`media.fields.${name}`)}</Label>
            <Input
              id={`quick-${name}`}
              className={ltr ? "ltr" : undefined}
              aria-invalid={name === "credit" && Boolean(creditError)}
              aria-describedby={name === "credit" && creditError ? "quick-credit-error" : undefined}
              placeholder={t(`media.fields.placeholders.${name}`)}
              {...register(name)}
            />
            {name === "credit" && creditError ? (
              <p id="quick-credit-error" className="text-xs text-destructive">
                {creditError}
              </p>
            ) : null}
          </div>
        ))}
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" className="min-h-11 sm:min-h-9" onClick={onChooseAnother}>
          <RotateCcw className="size-4" aria-hidden />
          {t("media.quickUpload.chooseAnother")}
        </Button>
        <Button type="submit" className="min-h-11 sm:min-h-9">
          <ImageUp className="size-4" aria-hidden />
          {t("media.quickUpload.uploadAndUse")}
        </Button>
      </div>
    </form>
  );
}
