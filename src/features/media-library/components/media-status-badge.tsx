"use client";

import { useTranslation } from "react-i18next";
import { Badge } from "@/shared/components/ui/badge";
import { cn } from "@/shared/utils/cn";
import type { MediaStatus } from "../types/media.types";

const STATUS_STYLES: Record<MediaStatus, { badge: string; dot: string }> = {
  ready: {
    badge: "border-transparent bg-success-soft text-success",
    dot: "bg-success",
  },
  processing: {
    badge: "border-transparent bg-warning-soft text-warning",
    dot: "bg-warning animate-pulse",
  },
  failed: {
    badge: "border-transparent bg-destructive-soft text-destructive",
    dot: "bg-destructive",
  },
};

export function MediaStatusBadge({ status, className }: { status: MediaStatus; className?: string }) {
  const { t } = useTranslation();
  const style = STATUS_STYLES[status];

  return (
    <Badge className={cn("gap-1.5 font-medium", style.badge, className)}>
      <span className={cn("size-1.5 rounded-full", style.dot)} aria-hidden />
      <span>{t(`media.statuses.${status}`)}</span>
    </Badge>
  );
}
