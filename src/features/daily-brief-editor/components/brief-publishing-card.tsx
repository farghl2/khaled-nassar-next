"use client";

import { useState } from "react";
import { CalendarClock, EyeOff, Send, Settings2, Trash2, XCircle } from "lucide-react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import type { BriefDto } from "@/shared/contracts/brief.contract";
import { kuwaitClock, kuwaitInstant } from "../lib/brief-items";
import type { BriefActions } from "../hooks/use-brief-editor-actions";
import { BriefChecklistDialog, type ChecklistResult } from "./brief-checklist-dialog";

interface BriefPublishingCardProps {
  brief: BriefDto;
  usualTime: string;
  /** 3 to 5 complete items. */
  enough: boolean;
  actions: BriefActions;
}

type Asking = { kind: "publish" } | { kind: "schedule"; at: string; clock: string };

/**
 * When the brief goes out (spec 06 §8.2): a time (the usual time from Settings, Kuwait), "Schedule" and
 * "Publish now", both through the checklist; "Cancel the schedule" and "Unpublish" once it is set or out.
 */
export function BriefPublishingCard({ brief, usualTime, enough, actions }: BriefPublishingCardProps) {
  const { t } = useTranslation();
  const [clock, setClock] = useState(() => (brief.scheduledAt ? kuwaitClock(brief.scheduledAt) : usualTime));
  const [asking, setAsking] = useState<Asking | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const status = brief.effectiveStatus;
  const busy = actions.busy;

  const confirm = async (result: ChecklistResult) => {
    if (!asking) return;
    const done = asking.kind === "publish" ? await actions.publish(result) : await actions.schedule({ ...result, scheduledAt: asking.at });
    if (done) setAsking(null);
  };

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4" aria-labelledby="brief-publishing-title">
      <h2 id="brief-publishing-title" className="font-bold">{t("briefEditor.publishing.title")}</h2>

      {status === "draft" ? (
        <>
          <div className="space-y-1.5">
            <Label htmlFor="brief-time">{t("briefEditor.publishing.time")}</Label>
            <Input id="brief-time" type="time" dir="ltr" value={clock} onChange={(event) => setClock(event.target.value)} className="min-h-11 w-40" />
            <p className="text-xs text-muted-foreground">
              {t("briefEditor.publishing.timeNote")}{" "}
              <Link href="/dashboard/settings/brief" className="inline-flex min-h-11 items-center gap-1 font-semibold text-primary underline-offset-4 hover:underline sm:min-h-0">
                <Settings2 className="size-3.5" aria-hidden />
                {t("briefEditor.publishing.usualTimeLink")}
              </Link>
            </p>
          </div>
          {!enough ? <p className="text-sm text-muted-foreground">{t("briefEditor.publishing.needItems")}</p> : null}
          <div className="flex flex-wrap gap-2">
            <Button type="button" className="min-h-11" disabled={!enough || busy || !clock} onClick={() => setAsking({ kind: "schedule", at: kuwaitInstant(brief.briefDate, clock), clock })}>
              <CalendarClock className="size-4" aria-hidden />
              {t("briefEditor.publishing.schedule", { time: clock })}
            </Button>
            <Button type="button" variant="outline" className="min-h-11" disabled={!enough || busy} onClick={() => setAsking({ kind: "publish" })}>
              <Send className="size-4" aria-hidden />
              {t("briefEditor.publishing.publishNow")}
            </Button>
          </div>
        </>
      ) : null}

      {status === "scheduled" ? (
        <div className="flex flex-wrap gap-2">
          <Button type="button" className="min-h-11" disabled={!enough || busy} onClick={() => setAsking({ kind: "publish" })}>
            <Send className="size-4" aria-hidden />
            {t("briefEditor.publishing.publishNow")}
          </Button>
          <Button type="button" variant="outline" className="min-h-11" disabled={busy} onClick={() => void actions.cancelSchedule()}>
            <XCircle className="size-4" aria-hidden />
            {t("briefEditor.publishing.cancelSchedule")}
          </Button>
        </div>
      ) : null}

      {status === "published" ? (
        <Button type="button" variant="outline" className="min-h-11 self-start" disabled={busy} onClick={() => void actions.unpublish()}>
          <EyeOff className="size-4" aria-hidden />
          {t("briefEditor.publishing.unpublish")}
        </Button>
      ) : null}

      {status !== "published" ? (
        <div className="flex flex-col gap-2 border-t border-border pt-3">
          {confirmingDelete ? <p className="text-sm text-muted-foreground">{t("briefEditor.publishing.deleteConfirm")}</p> : null}
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant={confirmingDelete ? "destructive" : "ghost"} className={confirmingDelete ? "min-h-11" : "min-h-11 text-destructive hover:text-destructive"} disabled={busy} onClick={() => (confirmingDelete ? actions.remove() : setConfirmingDelete(true))}>
              <Trash2 className="size-4" aria-hidden />
              {confirmingDelete ? t("briefEditor.publishing.deleteYes") : t("briefEditor.publishing.delete")}
            </Button>
            {confirmingDelete ? (
              <Button type="button" variant="ghost" className="min-h-11" onClick={() => setConfirmingDelete(false)}>
                {t("publishing.actions.cancel")}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      <BriefChecklistDialog
        open={asking !== null}
        pending={busy}
        confirmLabel={asking?.kind === "schedule" ? t("briefEditor.publishing.schedule", { time: asking.clock }) : t("briefEditor.publishing.publishNow")}
        onOpenChange={(open) => {
          if (!open) setAsking(null);
        }}
        onConfirm={(result) => void confirm(result)}
      />
    </section>
  );
}
