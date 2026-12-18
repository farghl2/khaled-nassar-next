"use client";

import { useState } from "react";
import { Camera, CloudOff, ImageIcon, Zap } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";
import { useQuickPublish, useSectionOptions } from "../hooks/use-quick-publish";
import type { QuickLanguage, QuickPublishSlots } from "../types/quick-publish.types";
import { QuickDone } from "./quick-done";

const slugify = (value: string) => value.toLowerCase().replace(/[\s_]+/g, "-").replace(/[^a-z0-9-]/g, "").replace(/-+/g, "-").replace(/^-+/, "").slice(0, 80);

/** One phone screen to publish breaking news in under a minute (A-QUICK-01, F-J04, prototype wording). */
export function QuickPublishView({ uploadImage, renderChecklist, renderReplaceNotice, renderBannerControls, renderLiveCoverageLink }: QuickPublishSlots) {
  const { t, i18n } = useTranslation();
  const { data: sections = [] } = useSectionOptions();
  const { state, submit, reset } = useQuickPublish(uploadImage);
  const [form, setForm] = useState({ headline: "", twoLines: "", slug: "", sectionId: "", language: "ar" as QuickLanguage });
  const [image, setImage] = useState<File | null>(null);
  const [checking, setChecking] = useState(false);
  const sectionId = form.sectionId || sections[0]?.id || "";
  const ready = form.headline.trim().length > 5 && form.slug.replace(/-+$/, "").length >= 2 && Boolean(sectionId);
  const set = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));

  if (state.step === "done") return <QuickDone articleId={state.articleId} language={state.language} share={state.share} bannerControls={renderBannerControls?.({ articleId: state.articleId, language: state.language })} liveCoverageLink={renderLiveCoverageLink?.({ articleId: state.articleId, language: state.language })} onAnother={() => (reset(), setForm({ ...form, headline: "", twoLines: "", slug: "" }), setImage(null))} />;
  const chip = (active: boolean) => ({ type: "button" as const, className: "min-h-11", variant: active ? ("default" as const) : ("outline" as const), "aria-pressed": active });

  return (
    <form className="flex flex-col gap-4 pb-24" onSubmit={(event) => (event.preventDefault(), ready && setChecking(true))}>
      <p className="rounded-md bg-destructive-soft p-3 text-sm"><b className="text-destructive">{t("quickPublish.breaking")}</b> {t("quickPublish.underAMinute")}</p>
      {state.step === "waiting" ? <p role="status" className="flex items-center gap-2 rounded-md bg-warning-soft p-3 text-sm text-warning"><CloudOff className="size-4" aria-hidden />{t("quickPublish.waiting")}</p> : null}
      {state.step === "error" ? <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm text-destructive">{state.message || t("quickPublish.failed")}</p> : null}
      <label className="flex flex-col gap-1 text-sm font-semibold">{t("editor.fields.title")} <span className="sr-only">*</span>
        <Input dir="auto" required maxLength={120} className="min-h-11 text-base" value={form.headline} placeholder={t("editor.fields.whatHappened")} onChange={(e) => set({ headline: e.target.value })} />
        <span className="text-xs font-normal text-muted-foreground">{form.headline.length} / 90</span>
      </label>
      <label className="flex flex-col gap-1 text-sm font-semibold">{t("quickPublish.twoLines")} <span className="font-normal text-muted-foreground">{t("editor.optional")}</span>
        <Textarea dir="auto" rows={3} maxLength={240} value={form.twoLines} onChange={(e) => set({ twoLines: e.target.value })} />
      </label>
      <fieldset className="flex flex-col gap-2"><legend className="mb-1 text-sm font-semibold">{t("quickPublish.photo")} <span className="font-normal text-muted-foreground">{t("editor.optional")}</span></legend>
        <div className="grid grid-cols-2 gap-2">
          <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md border border-border"><Camera className="size-4" aria-hidden />{t("quickPublish.camera")}<input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => setImage(e.target.files?.[0] ?? null)} /></label>
          <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md border border-border"><ImageIcon className="size-4" aria-hidden />{t("quickPublish.gallery")}<input type="file" accept="image/*" className="sr-only" onChange={(e) => setImage(e.target.files?.[0] ?? null)} /></label>
        </div>
        {image ? <p className="text-sm text-muted-foreground">{image.name} · {t("quickPublish.credit")}</p> : null}
      </fieldset>
      <fieldset className="flex flex-col gap-2"><legend className="mb-1 text-sm font-semibold">{t("editor.fields.section")}</legend>
        <div className="flex flex-wrap gap-2">{sections.map((s) => <Button key={s.id} {...chip(sectionId === s.id)} onClick={() => set({ sectionId: s.id })}>{i18n.language === "en" ? s.nameEn : s.nameAr}</Button>)}</div>
      </fieldset>
      <fieldset className="flex flex-col gap-2"><legend className="mb-1 text-sm font-semibold">{t("articles.fields.language")}</legend>
        <div className="flex gap-2">{(["ar", "en"] as const).map((l) => <Button key={l} {...chip(form.language === l)} onClick={() => set({ language: l })}>{l === "ar" ? "عربي" : "English"}</Button>)}</div>
      </fieldset>
      <label className="flex flex-col gap-1 text-sm font-semibold">{t("editor.fields.slug")}
        <Input dir="ltr" required className="ltr min-h-11" value={form.slug} placeholder="ring-road-closure" onChange={(e) => set({ slug: slugify(e.target.value) })} />
        <span className="text-xs font-normal text-muted-foreground">{t("quickPublish.slugHint")}</span>
      </label>
      {renderReplaceNotice?.({ language: form.language })}
      <div data-action-bar className="fixed inset-x-0 bottom-(--dashboard-bottom-bar) flex items-center gap-3 border-t border-border bg-card p-3">
        <span className="flex-1 text-sm text-muted-foreground">{ready ? t("quickPublish.ready") : t("quickPublish.required")}</span>
        <Button type="submit" variant="destructive" className="min-h-11" disabled={!ready || state.step === "sending"}><Zap className="size-4" aria-hidden />{t("quickPublish.publish")}</Button>
      </div>
      {renderChecklist({
        open: checking,
        onOpenChange: setChecking,
        onConfirm: (checklist, risky) => {
          setChecking(false);
          void submit({ language: form.language, headline: form.headline.trim(), twoLines: form.twoLines.trim() || undefined, sectionId, slug: form.slug.replace(/-+$/, ""), checklist, confirmRisky: risky, image: image ?? undefined, imageName: image?.name });
        },
      })}
    </form>
  );
}
