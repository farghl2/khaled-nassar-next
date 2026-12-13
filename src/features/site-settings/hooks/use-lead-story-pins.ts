"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { parseAsString, useQueryStates } from "nuqs";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { queryKeys } from "@/shared/api/query-keys";
import type { LeadStoryLanguage, PinLeadStoryRequestDto } from "@/shared/contracts/lead-story.contract";
import { reportError } from "@/shared/lib/report-error";
import { siteSettingsService } from "../services/site-settings.service";
import { settingsErrorMessage } from "./settings-error-message";

/** The lead-story page (spec 06 §8.2): search, pin and remove. Pins are read with `useLeadStories`. */

export function useLeadStoryArticleOptions(language: LeadStoryLanguage, q: string, articleId: string | null = null, enabled = true) {
  return useQuery({
    queryKey: queryKeys.settings.leadStoryArticleOptions(language, q, articleId),
    queryFn: () => siteSettingsService.leadStoryArticleOptions({ language, q, ...(articleId ? { articleId } : {}) }),
    enabled,
    meta: { silent: true },
  });
}

/** Pinning and removing both change the pins: the screen and the Navigation card read them again. */
function useLeadStoryChange<Input>(run: (input: Input) => Promise<unknown>, successKey: "settings.leadStory.saved" | "settings.leadStory.removed") {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: run,
    meta: { silent: true },
    onError: (error) => reportError(error, { source: "settings", message: settingsErrorMessage(t, error) }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.settings.leadStories() });
      toast.success(t(successKey));
    },
  });
}

export function usePinLeadStory(language: LeadStoryLanguage) {
  return useLeadStoryChange((body: PinLeadStoryRequestDto) => siteSettingsService.pinLeadStory(language, body), "settings.leadStory.saved");
}

export function useRemoveLeadStoryPin(language: LeadStoryLanguage) {
  return useLeadStoryChange(() => siteSettingsService.removeLeadStoryPin(language), "settings.leadStory.removed");
}

/** `?language=ar&article={id}` from the editor's "Pin as lead story": that language's card starts with the article chosen. */
export function useLeadStoryPreselect(): { language: LeadStoryLanguage; articleId: string } | null {
  const [{ language, article }] = useQueryStates({ language: parseAsString, article: parseAsString });
  if ((language !== "ar" && language !== "en") || !article) return null;
  return { language, articleId: article };
}
