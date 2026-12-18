"use client";

import { useTranslation } from "react-i18next";
import { formatCount } from "@/shared/lib/format-number";

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const DAYS = [0, 1, 2, 3, 4, 5, 6] as const;

/** When readers read (A-STATS-04): 7 days by 24 hours, Kuwait time. A real table: each cell says its numbers. */
export function Heatmap({ cells, caption }: { cells: readonly { day: number; hour: number; users: number }[]; caption: string }) {
  const { t, i18n } = useTranslation();
  const max = Math.max(1, ...cells.map((cell) => cell.users));
  const value = (day: (typeof DAYS)[number], hour: number) => cells.find((cell) => cell.day === day && cell.hour === hour)?.users ?? 0;
  return (
    <div className="max-w-full overflow-x-auto">
      <table className="border-separate border-spacing-0.5 text-[0.65rem]">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <td />
            {HOURS.map((hour) => (
              <th key={hour} scope="col" className="w-5 font-normal text-muted-foreground">
                {hour % 3 === 0 ? hour : <span className="sr-only">{hour}</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {DAYS.map((day) => (
            <tr key={day}>
              <th scope="row" className="pe-2 text-start font-semibold whitespace-nowrap text-muted-foreground">
                {t(`analytics.days.${day}`)}
              </th>
              {HOURS.map((hour) => {
                const users = value(day, hour);
                const label = t("analytics.audience.heatCell", { day: t(`analytics.days.${day}`), hour: `${String(hour).padStart(2, "0")}:00`, users: formatCount(users, i18n.language) });
                return (
                  <td key={hour} title={label} className="size-5 rounded-sm bg-primary" style={{ opacity: users === 0 ? 0.06 : 0.15 + (users / max) * 0.85 }}>
                    <span className="sr-only">{label}</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
