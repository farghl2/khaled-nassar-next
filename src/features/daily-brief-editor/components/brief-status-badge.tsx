"use client";

import { useTranslation } from "react-i18next";
import { Badge } from "@/shared/components/ui/badge";
import { cn } from "@/shared/utils/cn";
import type { BriefStatus } from "../services/brief.service";

const TONE: Record<BriefStatus | "late", string> = {
  draft: "bg-muted text-muted-foreground",
  scheduled: "bg-accent-soft text-accent-strong",
  published: "bg-success-soft text-success",
  late: "bg-warning-soft text-warning",
};

/** Status with a dot and a label, never colour alone (CLAUDE.md Rule 1); "late" for a schedule that didn't run. */
export function BriefStatusBadge({ status, late = false }: { status: BriefStatus; late?: boolean }) {
  const { t } = useTranslation();
  const tone = late ? "late" : status;
  return (
    <Badge variant="outline" className={cn("gap-1.5 border-transparent", TONE[tone])}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {t(`briefEditor.status.${tone}`)}
    </Badge>
  );
}
