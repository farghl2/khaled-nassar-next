"use client";

import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import type { BriefDto } from "@/shared/contracts/brief.contract";
import { briefService } from "../services/brief.service";
import type { BriefAutosave } from "./use-brief-autosave";
import { useBriefAction, useDeleteBrief } from "./use-briefs";

type Checklist = { checklist: { questionId: string; answer: boolean }[]; confirmRisky: boolean };

export type BriefActions = {
  busy: boolean;
  /** True when the brief went out; false when it didn't (the error is already shown). */
  publish: (input: Checklist) => Promise<boolean>;
  schedule: (input: Checklist & { scheduledAt: string }) => Promise<boolean>;
  cancelSchedule: () => Promise<boolean>;
  unpublish: () => Promise<boolean>;
  remove: () => void;
};

/**
 * The editor's status actions. Publish and schedule first send what autosave is still holding, so the
 * server counts the items on screen; a failed save stops them (its message is already in the save state).
 */
export function useBriefEditorActions(brief: BriefDto, autosave: BriefAutosave): BriefActions {
  const { t } = useTranslation();
  const publish = useBriefAction((input: Checklist) => briefService.publish(brief.id, input), "briefEditor.toasts.published");
  const schedule = useBriefAction((input: Checklist & { scheduledAt: string }) => briefService.schedule(brief.id, input), "briefEditor.toasts.scheduled");
  const cancel = useBriefAction(() => briefService.cancelSchedule(brief.id), "briefEditor.toasts.scheduleCancelled");
  const unpublish = useBriefAction(() => briefService.unpublish(brief.id), "briefEditor.toasts.unpublished");
  const remove = useDeleteBrief(brief.id);

  const savedFirst = async () => {
    const saved = await autosave.flush();
    if (!saved) toast.error(t("briefEditor.errors.saveFirst"));
    return saved;
  };
  const attempt = async <TInput,>(mutation: { mutateAsync: (input: TInput) => Promise<BriefDto> }, input: TInput) => {
    try {
      await mutation.mutateAsync(input);
      return true;
    } catch {
      return false;
    }
  };

  return {
    busy: publish.isPending || schedule.isPending || cancel.isPending || unpublish.isPending || remove.isPending,
    publish: async (input) => (await savedFirst()) && attempt(publish, input),
    schedule: async (input) => (await savedFirst()) && attempt(schedule, input),
    cancelSchedule: () => attempt(cancel, undefined),
    unpublish: () => attempt(unpublish, undefined),
    remove: () => remove.mutate(),
  };
}
