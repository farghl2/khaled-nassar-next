"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/shared/components/common/page-header";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { useCreatePage } from "../../hooks/use-pages";
import { useSettingsFieldErrors } from "../../hooks/use-settings-field-errors";
import { settingsErrorMessage } from "../../hooks/settings-error-message";
import { suggestSlug } from "../../lib/page-body";

/** /dashboard/settings/pages/new: a custom page's titles and address; the text is written in the editor next. */
export function NewPageForm() {
  const { t } = useTranslation();
  const router = useRouter();
  const create = useCreatePage();
  const [titleAr, setTitleAr] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const errors = useSettingsFieldErrors(create.error, {});
  const generic = create.error && Object.keys(errors).length === 0 ? settingsErrorMessage(t, create.error) : null;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    create.mutate({ titleAr: titleAr.trim(), titleEn: titleEn.trim(), slug: slug.trim() }, { onSuccess: (page) => router.push(`/dashboard/settings/pages/${page.id}`) });
  };

  const field = (id: string, label: string, value: string, onChange: (value: string) => void, options: { dir?: "rtl" | "ltr"; hint?: string } = {}) => (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} dir={options.dir} className="min-h-11" value={value} onChange={(event) => onChange(event.target.value)} aria-invalid={Boolean(errors[id])} aria-describedby={`${id}-hint`} />
      <p id={`${id}-hint`} className={errors[id] ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
        {errors[id] ?? options.hint ?? ""}
      </p>
    </div>
  );

  return (
    <form onSubmit={submit} className="flex w-full max-w-2xl flex-col gap-4">
      <PageHeader title={t("settings.pages.new")} back={{ href: "/dashboard/settings/pages", label: t("settings.groups.pages.title") }} />
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
        {field("titleAr", t("settings.pages.titleAr"), titleAr, setTitleAr, { dir: "rtl" })}
        {field("titleEn", t("settings.pages.titleEn"), titleEn, (value) => {
          setTitleEn(value);
          if (!slugTouched) setSlug(suggestSlug(value));
        }, { dir: "ltr" })}
        {field("slug", t("settings.pages.slug"), slug, (value) => {
          setSlugTouched(true);
          setSlug(value);
        }, { dir: "ltr", hint: t("settings.pages.slugHint") })}
        {generic ? (
          <p role="alert" className="text-sm text-destructive">
            {generic}
          </p>
        ) : null}
        <Button type="submit" className="min-h-11 self-start" disabled={create.isPending || !titleAr.trim() || !titleEn.trim() || !slug.trim()}>
          {t("settings.pages.create")}
        </Button>
      </div>
    </form>
  );
}
