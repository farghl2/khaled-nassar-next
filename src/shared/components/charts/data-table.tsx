import type { ReactNode } from "react";
import { cn } from "@/shared/utils/cn";

export type DataColumn<Row> = { key: string; label: ReactNode; cell: (row: Row) => ReactNode; numeric?: boolean };

/**
 * A plain table: every chart's table view and the report tables. Scrolls sideways inside its card on
 * phones instead of pushing the page; numbers line up at the end.
 */
export function DataTable<Row>({ caption, columns, rows, rowKey, className }: { caption: string; columns: readonly DataColumn<Row>[]; rows: readonly Row[]; rowKey: (row: Row, index: number) => string; className?: string }) {
  return (
    <div className={cn("max-w-full overflow-x-auto", className)}>
      <table className="w-full min-w-max border-collapse text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-border text-start text-xs text-muted-foreground">
            {columns.map((column) => (
              <th key={column.key} scope="col" className={cn("px-2 py-2 font-semibold", column.numeric ? "text-end" : "text-start")}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={rowKey(row, index)} className="border-b border-border/60 last:border-0">
              {columns.map((column) => (
                <td key={column.key} className={cn("px-2 py-2", column.numeric ? "text-end tabular-nums" : "text-start")}>
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
