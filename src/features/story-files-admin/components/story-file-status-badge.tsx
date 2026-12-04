"use client";

import { useTranslation } from "react-i18next";
import { Badge } from "@/shared/components/ui/badge";
import { cn } from "@/shared/utils/cn";
import { STATUS_TONE } from "../lib/names";
import type { StoryFileStatusFilter } from "../services/story-files.service";

/** Status with a dot and a label, never colour alone (CLAUDE.md Rule 1). */
export function StoryFileStatusBadge({ status }: { status: StoryFileStatusFilter }) {
  const { t } = useTranslation();
  return (
    <Badge variant="outline" className={cn("gap-1.5 border-transparent", STATUS_TONE[status])}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {t(`storyFiles.status.${status}`)}
    </Badge>
  );
}
