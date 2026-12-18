"use client";

import { Area, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart, Tooltip, XAxis, YAxis } from "recharts";
import { useTranslation } from "react-i18next";
import { formatCount } from "@/shared/lib/format-number";
import { ChartContainer, ChartLegendList, ChartTooltipBox, type ChartConfig } from "./chart";

export type ChartRow = Record<string, string | number | null>;
type Common = { rows: readonly ChartRow[]; config: ChartConfig; xKey: string; format?: (value: number) => string; className?: string };

function useAxes(format?: (value: number) => string) {
  const { i18n } = useTranslation();
  const rtl = i18n.language === "ar";
  const formatValue = format ?? ((value: number) => formatCount(value, i18n.language));
  return { rtl, formatValue };
}

/** Lines over time (users, views); in Arabic time runs right to left (spec 11 §8). */
export function TimeSeriesChart({ rows, config, xKey, format, className, area = false }: Common & { area?: boolean }) {
  const { rtl, formatValue } = useAxes(format);
  const keys = Object.keys(config);
  return (
    <>
      <ChartContainer config={config} className={className}>
        <ComposedChart data={[...rows]} margin={{ top: 8, right: 8, bottom: 0, left: 8 }} accessibilityLayer>
          <CartesianGrid vertical={false} />
          <XAxis dataKey={xKey} reversed={rtl} tickLine={false} axisLine={false} minTickGap={24} />
          <YAxis orientation={rtl ? "right" : "left"} tickLine={false} axisLine={false} width={44} tickFormatter={formatValue} />
          <Tooltip content={(props) => <ChartTooltipBox active={props.active} payload={props.payload as never} label={props.label} config={config} format={formatValue} />} />
          {keys.map((key) =>
            area ? (
              <Area key={key} dataKey={key} type="monotone" stackId="1" stroke={`var(--color-${key})`} fill={`var(--color-${key})`} fillOpacity={0.25} isAnimationActive={false} />
            ) : (
              <Line key={key} dataKey={key} type="monotone" stroke={`var(--color-${key})`} strokeWidth={2} dot={false} strokeDasharray={key.startsWith("previous") ? "4 4" : undefined} isAnimationActive={false} />
            ),
          )}
        </ComposedChart>
      </ChartContainer>
      {keys.length > 1 ? <ChartLegendList config={config} /> : null}
    </>
  );
}

/** Bars per bucket, stacked when there is more than one series (publishing by type, sources over time). */
export function StackedBarsChart({ rows, config, xKey, format, className }: Common) {
  const { rtl, formatValue } = useAxes(format);
  return (
    <>
      <ChartContainer config={config} className={className}>
        <BarChart data={[...rows]} margin={{ top: 8, right: 8, bottom: 0, left: 8 }} accessibilityLayer>
          <CartesianGrid vertical={false} />
          <XAxis dataKey={xKey} reversed={rtl} tickLine={false} axisLine={false} minTickGap={16} />
          <YAxis orientation={rtl ? "right" : "left"} tickLine={false} axisLine={false} width={44} tickFormatter={formatValue} />
          <Tooltip content={(props) => <ChartTooltipBox active={props.active} payload={props.payload as never} label={props.label} config={config} format={formatValue} />} />
          {Object.keys(config).map((key) => (
            <Bar key={key} dataKey={key} stackId="1" fill={`var(--color-${key})`} isAnimationActive={false} />
          ))}
        </BarChart>
      </ChartContainer>
      {Object.keys(config).length > 1 ? <ChartLegendList config={config} /> : null}
    </>
  );
}

/** Horizontal bars for a ranked list: countries, sources, sections. One series, labelled by `xKey`. */
export function RankedBarsChart({ rows, config, xKey, format, className }: Common) {
  const { rtl, formatValue } = useAxes(format);
  const [key] = Object.keys(config);
  return (
    <ChartContainer config={config} className={className ?? "h-72"}>
      <BarChart data={[...rows]} layout="vertical" margin={{ top: 0, right: 8, bottom: 0, left: 8 }} accessibilityLayer>
        <XAxis type="number" hide reversed={rtl} />
        <YAxis type="category" dataKey={xKey} orientation={rtl ? "right" : "left"} tickLine={false} axisLine={false} width={110} />
        <Tooltip content={(props) => <ChartTooltipBox active={props.active} payload={props.payload as never} label={props.label} config={config} format={formatValue} />} />
        <Bar dataKey={key ?? "value"} fill={`var(--color-${key})`} radius={4} isAnimationActive={false} />
      </BarChart>
    </ChartContainer>
  );
}

/** Two to five parts of a whole (Arabic vs English, devices). The legend carries the numbers. */
export function DonutChart({ rows, config, xKey, valueKey, format, className }: Common & { valueKey: string }) {
  const { formatValue } = useAxes(format);
  const colours = Object.values(config).map((series) => series.color);
  return (
    <>
      <ChartContainer config={config} className={className ?? "h-56"}>
        <PieChart accessibilityLayer>
          <Tooltip content={(props) => <ChartTooltipBox active={props.active} payload={props.payload as never} config={config} format={formatValue} />} />
          <Pie data={[...rows]} dataKey={valueKey} nameKey={xKey} innerRadius="55%" outerRadius="85%" isAnimationActive={false}>
            {rows.map((row, index) => (
              <Cell key={String(row[xKey])} fill={colours[index % colours.length]} />
            ))}
          </Pie>
        </PieChart>
      </ChartContainer>
      <ChartLegendList config={config} />
    </>
  );
}
