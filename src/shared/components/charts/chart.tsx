"use client";

import type { CSSProperties, ReactElement, ReactNode } from "react";
import { ResponsiveContainer } from "recharts";
import { cn } from "@/shared/utils/cn";

/** A series: its label and colour token (spec 11 §2.1, shadcn Chart's config). */
export type ChartConfig = Record<string, { label: string; color: string }>;

/** Sizes the chart and exposes each series colour as `--color-{key}`, as shadcn Chart does. */
export function ChartContainer({ config, className, children }: { config: ChartConfig; className?: string; children: ReactNode }) {
  const style = Object.fromEntries(Object.entries(config).map(([key, series]) => [`--color-${key}`, series.color])) as CSSProperties;
  return (
    <div className={cn("h-64 w-full text-xs [&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground [&_.recharts-cartesian-grid_line]:stroke-border", className)} style={style}>
      <ResponsiveContainer width="100%" height="100%">
        {children as ReactElement}
      </ResponsiveContainer>
    </div>
  );
}

type TooltipItem = { name?: unknown; value?: unknown; color?: string; dataKey?: unknown };

/** The tooltip box: the point's label, then each series with its colour and value. */
export function ChartTooltipBox({ active, payload, label, config, format }: { active?: boolean; payload?: readonly TooltipItem[]; label?: unknown; config: ChartConfig; format: (value: number) => string }) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
      {label !== undefined ? <p className="mb-1 font-semibold">{String(label)}</p> : null}
      <ul className="space-y-0.5">
        {payload.map((item) => {
          const key = String(item.name ?? item.dataKey ?? "");
          return (
            <li key={key} className="flex items-center gap-2">
              <span aria-hidden className="size-2.5 rounded-sm" style={{ background: item.color }} />
              <span className="text-muted-foreground">{config[key]?.label ?? key}</span>
              <span className="ms-auto font-semibold tabular-nums">{typeof item.value === "number" ? format(item.value) : String(item.value ?? "")}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** A legend that is plain text, so it reads the same with or without colour. */
export function ChartLegendList({ config }: { config: ChartConfig }) {
  return (
    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {Object.entries(config).map(([key, series]) => (
        <li key={key} className="flex items-center gap-1.5">
          <span aria-hidden className="size-2.5 rounded-sm" style={{ background: series.color }} />
          {series.label}
        </li>
      ))}
    </ul>
  );
}

export const CHART_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"] as const;
