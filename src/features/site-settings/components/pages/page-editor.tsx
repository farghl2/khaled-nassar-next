"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, RotateCcw, Save, Send, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/shared/components/common/page-header";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Skeleton } from "@/shared/components/ui/skeleton";
import type { PageBlockDto, PageDto, UpdatePageRequest } from "@/shared/contracts/pages.contract";
import { usePageActions, usePageRevisions } from "../../hooks/use-pages";
import { useSettingsFieldErrors } from "../../hooks/use-settings-field-errors";
import { settingsErrorMessage } from "../../hooks/settings-error-message";
import { formatWhen } from "../../lib/history-values";
import { ChoiceChips } from "../kit/choice-chips";
import { PageBodyEditor } from "./page-body-editor";
import { PageStatusBadge } from "./page-status-badge";

type Draft = { titleAr: string; titleEn: string; slug: string; bodyAr: PageBlockDto[]; bodyEn: PageBlockDto[] };

const draftOf = (page: PageDto): Draft => ({ titleAr: page.titleAr, titleEn: page.titleEn, slug: page.slug, bodyAr: page.bodyAr, bodyEn: page.bodyEn });

/** Only the fields that changed, so a save never sends an untouched body back. */
function changesOf(page: PageDto, draft: Draft): UpdatePageRequest {
  const changes: UpdatePageRequest = {};
  if (draft.titleAr !== page.titleAr) changes.titleAr = draft.titleAr;
  if (draft.titleEn !== page.titleEn) changes.titleEn = draft.titleEn;
  if (page.kind === "custom" && draft.slug !== page.slug) changes.slug = draft.slug;
  if (JSON.stringify(draft.bodyAr) !== JSON.stringify(page.bodyAr)) changes.bodyAr = draft.bodyAr;
  if (JSON.stringify(draft.bodyEn) !== JSON.stringify(page.bodyEn)) changes.bodyEn = draft.bodyEn;
  return changes;
}

/**
 * /dashboard/settings/pages/[id] (spec 08 §2.6, §8.1): edit the working copy in both languages, preview,
 * publish. Readers keep the published copy until "Publish". Required pages have no Delete or Unpublish.
 */
export function PageEditor({ page }: { page: PageDto }) {
  const { t } = useTranslation();
  const router = useRouter();
  const actions = usePageActions(page.id);
  const [draft, setDraft] = useState<Draft>(() => draftOf(page));
  const [language, setLanguage] = useState<"ar" | "en">("ar");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const changes = changesOf(page, draft);
  const dirty = Object.keys(changes).length > 0;
  const lastError = actions.save.error ?? actions.publish.error;
  const errors = useSettingsFieldErrors(lastError, {});
  const generic = lastError && Object.keys(errors).length === 0 ? settingsErrorMessage(t, lastError) : null;
  const busy = actions.save.isPending || actions.publish.isPending || actions.unpublish.isPending;
  const set = <Key extends keyof Draft>(key: Key, value: Draft[Key]) => setDraft((current) => ({ ...current, [key]: value }));

  const save = (then?: () => void) => {
    if (!dirty) return then?.();
    actions.save.mutate(changes, {
      onSuccess: (saved) => {
        setDraft(draftOf(saved));
        then?.();
      },
    });
  };
  const publish = () => save(() => actions.publish.mutate(undefined, { onSuccess: (saved) => setDraft(draftOf(saved)) }));

  const titleField = (key: "titleAr" | "titleEn", dir: "rtl" | "ltr") => (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={key}>{t(`settings.pages.${key}`)}</Label>
      <Input id={key} dir={dir} className="min-h-11" maxLength={120} value={draft[key]} onChange={(event) => set(key, event.target.value)} aria-invalid={Boolean(errors[key])} />
      {errors[key] ? <p className="text-sm text-destructive">{errors[key]}</p> : null}
    </div>
  );
  const bodyKey = language === "ar" ? "bodyAr" : "bodyEn";

  return (
    <div className="flex w-full flex-col gap-4">
      <PageHeader title={page.titleAr || page.titleEn} back={{ href: "/dashboard/settings/pages", label: t("settings.groups.pages.title") }} />
      <div className="flex flex-wrap items-center gap-2">
        <PageStatusBadge status={page.status} hasUnpublishedChanges={page.hasUnpublishedChanges || dirty} />
        {page.isRequired ? <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">{t("settings.pages.required")}</span> : null}
        {page.publishedAt ? <span className="text-sm text-muted-foreground">{t("settings.pages.publishedOn", { when: formatWhen(page.publishedAt, language) })}</span> : null}
      </div>

      <section className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4" aria-labelledby="page-fields">
        <h2 id="page-fields" className="sr-only">
          {t("settings.pages.content")}
        </h2>
        <div className="grid gap-3 lg:grid-cols-2">
          {titleField("titleAr", "rtl")}
          {titleField("titleEn", "ltr")}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="slug">{t("settings.pages.slug")}</Label>
          <Input id="slug" dir="ltr" className="min-h-11" value={draft.slug} readOnly={page.kind !== "custom"} onChange={(event) => set("slug", event.target.value)} aria-invalid={Boolean(errors.slug)} aria-describedby="slug-hint" />
          <p id="slug-hint" className={errors.slug ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
            {errors.slug ?? (page.kind === "custom" ? t("settings.pages.slugChangeHint") : t("settings.pages.slugFixed"))}
          </p>
        </div>
        <ChoiceChips
          id="body-language"
          label={t("settings.pages.bodyLanguage")}
          value={language}
          options={[
            { value: "ar" as const, label: t("settings.pages.arabic") },
            { value: "en" as const, label: t("settings.pages.english") },
          ]}
          onChange={setLanguage}
        />
        <PageBodyEditor key={`${language}-${page.updatedAt}`} id={bodyKey} language={language} label={t(`settings.pages.${bodyKey}`)} value={draft[bodyKey]} onChange={(blocks) => set(bodyKey, blocks)} invalid={Boolean(errors[bodyKey])} />
        {errors.bodyAr || errors.bodyEn ? <p className="text-sm text-destructive">{[errors.bodyAr && `${t("settings.pages.arabic")}: ${errors.bodyAr}`, errors.bodyEn && `${t("settings.pages.english")}: ${errors.bodyEn}`].filter(Boolean).join(" · ")}</p> : null}
        {page.kind === "credits" ? <p className="text-sm text-muted-foreground">{t("settings.pages.creditsNote")}</p> : null}
        {page.kind === "privacy" ? <p className="text-sm text-muted-foreground">{t("settings.pages.privacyNote")}</p> : null}
        {generic ? (
          <p role="alert" className="text-sm text-destructive">
            {generic}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" className="min-h-11" disabled={!dirty || busy} onClick={() => save()}>
            <Save className="size-4" aria-hidden />
            {t("settings.pages.saveDraft")}
          </Button>
          <Button type="button" variant="outline" className="min-h-11" asChild>
            <Link href={`/dashboard/settings/pages/${page.id}/preview?language=${language}`}>
              <Eye className="size-4" aria-hidden />
              {t("settings.pages.preview")}
            </Link>
          </Button>
          <Button type="button" className="min-h-11" disabled={busy || (!dirty && page.status === "published" && !page.hasUnpublishedChanges)} onClick={publish}>
            <Send className="size-4" aria-hidden />
            {t("settings.pages.publish")}
          </Button>
          {page.status === "published" && !page.isRequired ? (
            <Button type="button" variant="outline" className="min-h-11" disabled={busy} onClick={() => actions.unpublish.mutate()}>
              <EyeOff className="size-4" aria-hidden />
              {t("settings.pages.unpublish")}
            </Button>
          ) : null}
          {page.kind === "custom" ? (
            confirmDelete ? (
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-sm">{t("settings.pages.deleteConfirm")}</span>
                <Button type="button" variant="destructive" className="min-h-11" disabled={actions.remove.isPending} onClick={() => actions.remove.mutate(undefined, { onSuccess: () => router.push("/dashboard/settings/pages") })}>
                  {t("settings.pages.deleteYes")}
                </Button>
                <Button type="button" variant="outline" className="min-h-11" onClick={() => setConfirmDelete(false)}>
                  {t("settings.pages.cancel")}
                </Button>
              </span>
            ) : (
              <Button type="button" variant="ghost" className="min-h-11 text-destructive" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="size-4" aria-hidden />
                {t("settings.pages.delete")}
              </Button>
            )
          ) : null}
        </div>
      </section>

      <PageRevisions page={page} onRestored={(restored) => setDraft(draftOf(restored))} />
    </div>
  );
}

/** Published versions with "Restore" (spec 08 §2.6): restoring brings the text back and republishes a live page. */
function PageRevisions({ page, onRestored }: { page: PageDto; onRestored: (page: PageDto) => void }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language === "en" ? "en" : "ar";
  const revisions = usePageRevisions(page.id);
  const { restore } = usePageActions(page.id);
  return (
    <section className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4" aria-labelledby="page-revisions">
      <h2 id="page-revisions" className="font-semibold">
        {t("settings.pages.revisions")}
      </h2>
      {revisions.isPending ? (
        <Skeleton className="h-12 rounded-lg" />
      ) : revisions.isError || revisions.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">{revisions.isError ? t("settings.errors.generic") : t("settings.pages.noRevisions")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {revisions.data.map((revision) => (
            <li key={revision.id} className="flex flex-wrap items-center gap-2 py-2">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{t(`settings.pages.actions.${revision.action}`)}: {revision.title[language] || revision.title.ar}</span>
                <span className="block text-sm text-muted-foreground">{formatWhen(revision.createdAt, language)}</span>
              </span>
              <Button type="button" variant="outline" className="min-h-11" disabled={restore.isPending} onClick={() => restore.mutate(revision.id, { onSuccess: onRestored })}>
                <RotateCcw className="size-4" aria-hidden />
                {t("settings.pages.restore")}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
