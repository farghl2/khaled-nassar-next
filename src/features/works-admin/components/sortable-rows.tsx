"use client";

import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/utils/cn";
import { moveTo } from "../lib/reorder";

/**
 * A list in manual order (spec 10 §8): drag the handle on desktop, up/down buttons everywhere (phones and
 * keyboards). `canMove` false shows the rows without moving controls.
 */
export function SortableRows<T extends { id: string }>({ items, canMove, label, onReorder, children }: { items: T[]; canMove: boolean; label: (item: T) => string; onReorder: (next: T[]) => void; children: (item: T) => ReactNode }) {
  const { t } = useTranslation();
  const [dragged, setDragged] = useState<number | null>(null);
  return (
    <ol className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
      {items.map((item, index) => (
        <li
          key={item.id}
          className={cn("flex items-center gap-2 p-3", dragged === index && "opacity-60")}
          onDragOver={(event) => canMove && dragged !== null && event.preventDefault()}
          onDrop={() => {
            if (dragged !== null) onReorder(moveTo(items, dragged, index));
            setDragged(null);
          }}
        >
          {canMove ? (
            <span draggable onDragStart={() => setDragged(index)} onDragEnd={() => setDragged(null)} className="hidden cursor-grab text-muted-foreground md:block" aria-hidden>
              <GripVertical className="size-4" />
            </span>
          ) : null}
          <div className="min-w-0 flex-1">{children(item)}</div>
          {canMove ? (
            <div className="flex shrink-0 flex-col sm:flex-row">
              <Button type="button" variant="ghost" size="icon" className="size-11" disabled={index === 0} aria-label={t("worksAdmin.moveUp", { name: label(item) })} onClick={() => onReorder(moveTo(items, index, index - 1))}>
                <ArrowUp className="size-4" aria-hidden />
              </Button>
              <Button type="button" variant="ghost" size="icon" className="size-11" disabled={index === items.length - 1} aria-label={t("worksAdmin.moveDown", { name: label(item) })} onClick={() => onReorder(moveTo(items, index, index + 1))}>
                <ArrowDown className="size-4" aria-hidden />
              </Button>
            </div>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
