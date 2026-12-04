"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Link2, MessageSquareText, Save } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FormCard } from "@/shared/components/common/form-fields";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Switch } from "@/shared/components/ui/switch";
import type { TimelineEntryAdminDto } from "@/shared/contracts/story-files.contract";
import { useFieldErrors } from "../hooks/use-field-errors";
import { useFileMutation } from "../hooks/use-story-files";
import { storyFilesService } from "../services/story-files.service";
import { CountedField } from "./counted-field";

const todayInKuwait = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuwait" }).format(new Date());

type EventValues = { eventDate: string; textAr: string; textEn: string; sourceAr: string; sourceEn: string; sourceUrl: string; isKey: boolean };

const valuesOf = (entry?: TimelineEntryAdminDto): EventValues => ({
  eventDate: entry?.date ?? todayInKuwait(),
  textAr: entry?.textAr ?? "",
  textEn: entry?.textEn ?? "",
  sourceAr: entry?.sourceAr ?? "",
  sourceEn: entry?.sourceEn ?? "",
  sourceUrl: entry?.sourceUrl ?? "",
  isKey: entry?.isKey ?? false,
});

const clean = (value: string) => (value.trim() ? value.trim() : null);

/**
 * Add or edit a timeline event (spec 05 §8 `timeline-event-form`). A linked event takes its date and
 * source from its article, so only its custom line per language and "Key event" can change.
 */
export function TimelineEventForm({ fileId, entry }: { fileId: string; entry?: TimelineEntryAdminDto }) {
  const { t } = useTranslation();
  const router = useRouter();
  const [values, setValues] = useState(() => valuesOf(entry));
  const linked = entry?.kind === "linked";
  const save = useFileMutation(
    fileId,
    async (input: EventValues) => {
      const text = { textAr: clean(input.textAr), textEn: clean(input.textEn), isKey: input.isKey };
      if (linked) return storyFilesService.updateEvent(fileId, entry!.id, text);
      const manual = { ...text, eventDate: input.eventDate, sourceAr: clean(input.sourceAr), sourceEn: clean(input.sourceEn), sourceUrl: clean(input.sourceUrl) };
      return entry ? storyFilesService.updateEvent(fileId, entry.id, manual) : storyFilesService.addEvent(fileId, manual);
    },
    entry ? "storyFiles.toasts.eventSaved" : "storyFiles.toasts.eventAdded",
  );
  const errors = useFieldErrors(save.error);
  const set = (field: keyof EventValues) => (value: string) => setValues((current) => ({ ...current, [field]: value }));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    save.mutate(values, { onSuccess: () => router.push(`/dashboard/files/${fileId}`) });
  };

  return (
    <form className="flex flex-col gap-4 pb-20 sm:pb-0" onSubmit={submit} noValidate>
      <FormCard title={t("storyFiles.event.when")} icon={<CalendarDays className="size-4 text-primary" aria-hidden />}>
        <div className="space-y-1.5">
          <Label htmlFor="event-date">{t("storyFiles.event.date")}</Label>
          {linked ? (
            <p className="text-sm text-muted-foreground">{entry?.date ?? t("storyFiles.timeline.notPublished")} · {t("storyFiles.event.fromArticle")}</p>
          ) : (
            <Input id="event-date" type="date" dir="ltr" value={values.eventDate} onChange={(event) => set("eventDate")(event.target.value)} className="min-h-11 sm:min-h-9" aria-invalid={Boolean(errors.eventDate)} aria-describedby="event-date-note" />
          )}
          <p id="event-date-note" className={`text-xs ${errors.eventDate ? "text-destructive" : "text-muted-foreground"}`}>{errors.eventDate ?? t("storyFiles.event.dateHint")}</p>
        </div>
        <div className="flex items-center justify-between gap-3 self-end rounded-md border border-border p-3">
          <Label htmlFor="event-key">{t("storyFiles.event.isKey")}</Label>
          <Switch id="event-key" checked={values.isKey} onCheckedChange={(isKey) => setValues((current) => ({ ...current, isKey }))} />
        </div>
      </FormCard>
      <FormCard title={t("storyFiles.event.what")} icon={<MessageSquareText className="size-4 text-primary" aria-hidden />}>
        <CountedField id="event-textAr" label={t("storyFiles.event.textAr")} value={values.textAr} onChange={set("textAr")} max={200} error={errors.textAr} optional={linked} placeholder={linked ? (entry?.headline?.ar ?? undefined) : undefined} hint={linked ? t("storyFiles.event.customLineHint") : undefined} />
        <CountedField id="event-textEn" label={t("storyFiles.event.textEn")} value={values.textEn} onChange={set("textEn")} max={200} error={errors.textEn} optional ltr placeholder={linked ? (entry?.headline?.en ?? undefined) : undefined} hint={linked ? t("storyFiles.event.customLineHint") : undefined} />
      </FormCard>
      {linked ? null : (
        <FormCard title={t("storyFiles.event.source")} icon={<Link2 className="size-4 text-primary" aria-hidden />}>
          <CountedField id="event-sourceAr" label={t("storyFiles.event.sourceAr")} value={values.sourceAr} onChange={set("sourceAr")} max={120} error={errors.sourceAr} optional />
          <CountedField id="event-sourceEn" label={t("storyFiles.event.sourceEn")} value={values.sourceEn} onChange={set("sourceEn")} max={120} error={errors.sourceEn} optional ltr />
          <div className="sm:col-span-2">
            <CountedField id="event-sourceUrl" label={t("storyFiles.event.sourceUrl")} value={values.sourceUrl} onChange={set("sourceUrl")} max={500} error={errors.sourceUrl} optional ltr hint={t("storyFiles.event.sourceUrlHint")} />
          </div>
        </FormCard>
      )}
      <div data-action-bar className="fixed inset-x-0 bottom-(--dashboard-bottom-bar) z-10 border-t border-border bg-background p-3 sm:static sm:border-0 sm:bg-transparent sm:p-0">
        <Button type="submit" className="min-h-11 w-full sm:w-auto" disabled={save.isPending}>
          <Save className="size-4" aria-hidden />
          {save.isPending ? t("storyFiles.saving") : entry ? t("storyFiles.save") : t("storyFiles.timeline.add")}
        </Button>
      </div>
    </form>
  );
}
