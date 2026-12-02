"use client";

import { useTranslation } from "react-i18next";
import { Badge } from "@/shared/components/ui/badge";
import { cn } from "@/shared/utils/cn";

type StatusKey = "draft" | "ready_for_review" | "rejected" | "scheduled" | "published" | "unpublished" | "archived";

const TONE: Record<StatusKey, string> = {
  published: "bg-success-soft text-success",
  scheduled: "bg-primary-soft text-primary",
  ready_for_review: "bg-warning-soft text-warning",
  rejected: "bg-destructive-soft text-destructive",
  unpublished: "bg-muted text-muted-foreground",
  draft: "bg-muted text-foreground",
  archived: "bg-muted text-muted-foreground",
};

/** Status with a dot and a label, never colour alone (CLAUDE.md Rule 1). */
export function ArticleStatusBadge({ status }: { status: StatusKey }) {
  const { t } = useTranslation();
  return (
    <Badge variant="outline" className={cn("gap-1.5 border-transparent", TONE[status])}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {t(`articles.statuses.${status}`)}
    </Badge>
  );
}
