"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Save } from "lucide-react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/shared/components/common/page-header";
import { Button } from "@/shared/components/ui/button";
import type { SettingsForm } from "../../hooks/use-settings-form";

const HUB = "/dashboard/settings";

interface SettingsFormPageProps {
  title: string;
  form: SettingsForm;
  /** Save stays off while a rule fails in the browser (e.g. a low-contrast colour). */
  saveBlocked?: boolean;
  children: ReactNode;
}

/** Scrolls to and highlights the field a search result pointed at (`#field-logoMediaId`). */
function useHighlightedField() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id.startsWith("field-")) return;
    const element = document.getElementById(id);
    if (!element) return;
    element.scrollIntoView({ block: "center" });
    element.focus({ preventScroll: true });
    element.dataset.highlighted = "true";
    const timer = window.setTimeout(() => delete element.dataset.highlighted, 2500);
    return () => window.clearTimeout(timer);
  }, []);
}

/** Closing the tab with unsaved changes asks the browser's own question. */
function useBeforeUnload(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [active]);
}

/**
 * The frame of every settings form (spec 08 §8.1): back to the hub, the unsaved pill, the in-page leave
 * prompt, cards of fields, and Save (sticky at the bottom on phones, at the top on desktop).
 */
export function SettingsFormPage({ title, form, saveBlocked = false, children }: SettingsFormPageProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  useHighlightedField();
  useBeforeUnload(form.dirty);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!saveBlocked && form.dirty) form.submit();
  };

  return (
    <form className="flex w-full flex-col gap-4 [&_[data-highlighted]]:ring-[3px] [&_[data-highlighted]]:ring-ring/60" onSubmit={submit} noValidate>
      <PageHeader title={title} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={HUB}
          onClick={(event) => {
            if (!form.dirty) return;
            event.preventDefault();
            setLeaving(true);
          }}
          className="inline-flex min-h-11 w-fit items-center gap-1 rounded-md text-sm font-semibold text-muted-foreground hover:text-foreground"
        >
          <ChevronRight className="size-4 ltr:rotate-180" aria-hidden />
          {t("settings.hub.title")}
        </Link>
        {form.dirty ? <span className="rounded-full bg-warning-soft px-3 py-1 text-xs font-semibold text-warning">{t("settings.form.unsavedPill")}</span> : null}
      </div>

      {leaving ? (
        <div role="alertdialog" aria-labelledby="leave-title" className="flex flex-col gap-3 rounded-lg border border-warning bg-warning-soft p-4">
          <p id="leave-title" className="font-semibold">
            {t("settings.form.unsavedPill")}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" className="min-h-11" disabled={saveBlocked || form.saving} onClick={() => form.submit(() => router.push(HUB))}>
              {t("settings.form.leave.save")}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => {
                form.discard();
                router.push(HUB);
              }}
            >
              {t("settings.form.leave.discard")}
            </Button>
            <Button type="button" variant="ghost" className="min-h-11" onClick={() => setLeaving(false)}>
              {t("settings.form.leave.stay")}
            </Button>
          </div>
        </div>
      ) : null}

      {form.restoredDraft ? <p className="rounded-lg bg-muted px-4 py-3 text-sm">{t("settings.form.draftRestored")}</p> : null}

      <div
        data-action-bar
        className="fixed inset-x-0 bottom-(--dashboard-bottom-bar) z-20 flex items-center gap-3 border-t border-border bg-card p-3 sm:sticky sm:top-16 sm:rounded-lg sm:border"
      >
        <span className="flex-1 text-sm text-muted-foreground" aria-live="polite">
          {form.dirty ? t("settings.form.unsaved") : t("settings.form.savedState")}
        </span>
        <Button type="submit" className="min-h-11" disabled={!form.dirty || saveBlocked || form.saving}>
          <Save className="size-4" aria-hidden />
          {form.saving ? t("settings.form.saving") : t("settings.form.save")}
        </Button>
      </div>

      {children}
    </form>
  );
}
