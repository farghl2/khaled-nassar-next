"use client";

import { useTranslation } from "react-i18next";
import { Badge } from "@/shared/components/ui/badge";
import type { StaffStatusDto } from "@/shared/contracts/staff.contract";
import { cn } from "@/shared/utils/cn";

interface StaffStatusBadgeProps {
  status: StaffStatusDto;
  removedAt: string | null;
}

const STYLE_BY_KEY = {
  active: { badge: "bg-success-soft text-success border-transparent", dot: "bg-success" },
  suspended: { badge: "bg-destructive-soft text-destructive border-transparent", dot: "bg-destructive" },
  expired: { badge: "bg-warning-soft text-warning border-transparent", dot: "bg-warning" },
  removed: { badge: "bg-muted text-muted-foreground border-transparent", dot: "bg-muted-foreground" },
} as const;

export function StaffStatusBadge({ status, removedAt }: StaffStatusBadgeProps) {
  const { t } = useTranslation();
  const key = removedAt ? "removed" : status;
  const styles = STYLE_BY_KEY[key];

  return (
    <Badge variant="outline" className={cn("gap-1.5 font-medium", styles.badge)}>
      <span className={cn("size-1.5 rounded-full", styles.dot)} aria-hidden />
      {t(`team.status.${key}`)}
    </Badge>
  );
}
