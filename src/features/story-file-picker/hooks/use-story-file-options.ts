"use client";

import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/query-keys";
import { storyFilePickerService } from "../services/story-file-picker.service";

/** The files an article can join. Few at a time (a journalist follows a handful), so one list is enough. */
export function useStoryFileOptions(enabled = true) {
  return useQuery({ queryKey: queryKeys.storyFiles.options(""), queryFn: () => storyFilePickerService.options(), enabled, staleTime: 60_000 });
}

/** One file by id, closed or not; for a filter opened from a file's page. */
export function useStoryFileById(id: string | undefined) {
  return useQuery({
    queryKey: [...queryKeys.storyFiles.all, "by-id", id ?? ""],
    queryFn: async () => (await storyFilePickerService.byIds([id!]))[0] ?? null,
    enabled: Boolean(id),
    staleTime: 60_000,
  });
}
