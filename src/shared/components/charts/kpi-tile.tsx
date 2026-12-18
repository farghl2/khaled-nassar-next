"use client";

import { ArrowDownRight, ArrowUpRight, Minus, Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { KpiDto } from "@/shared/contracts/analytics.contract";
import { formatPercent } from "@/shared/lib/format-number";
import { cn } from "@/shared/utils/cn";
import { Sparkline } from "./sparkline";

/** One number with its change: an arrow and words, never colour alone (spec 11 §8). ★ marks the main measure. */
export function KpiTile({ label, kpi, format, main = false, note }: { label: string; kpi: KpiDto | null; format: (value: number) => string; main?: boolean; note?: string }) {
  const { t, i18n } = useTranslation();
  const change = kpi?.change;
  const direction = typeof change === "number" ? (change > 0.005 ? "up" : change < -0.005 ? "down" : "flat") : null;
  const Arrow = direction === "up" ? ArrowUpRight : direction === "down" ? ArrowDownRight : Minus;
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-xl border border-border bg-card p-4">
      <p className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
        {main ? <Star className="size-3.5 fill-accent text-accent" aria-label={t("analytics.kpi.main")} /> : null}
        {label}
      </p>
      <p className="text-2xl font-bold tabular-nums">{kpi ? format(kpi.value) : "—"}</p>
      {change === "new" ? <p className="text-xs font-semibold text-success">{t("analytics.kpi.new")}</p> : null}
      {direction ? (
        <p className={cn("flex items-center gap-1 text-xs font-semibold", direction === "up" ? "text-success" : direction === "down" ? "text-destructive" : "text-muted-foreground")}>
          <Arrow className="size-3.5" aria-hidden />
          {t(`analytics.kpi.${direction}`, { change: formatPercent(Math.abs(change as number), i18n.language) })}
        </p>
      ) : null}
      {note ? <p className="text-xs text-muted-foreground">{note}</p> : null}
      {kpi && kpi.trend.length > 1 ? <Sparkline values={kpi.trend} /> : null}
    </div>
  );
}
