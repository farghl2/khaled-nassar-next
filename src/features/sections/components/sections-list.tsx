"use client";

import Link from "next/link";
import { FolderTree, Plus, RotateCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { useReorderSections, useSections } from "../hooks/use-sections";
import { SectionRow } from "./section-row";
import { SectionsSkeleton } from "./sections-skeleton";

/** The ordered list of sections with loading, empty and error states (spec 04 §8). The page checks `taxonomy`. */
export function SectionsList() {
  const { t } = useTranslation();
  const { data: sections, isPending, isError, refetch } = useSections();
  const reorder = useReorderSections();

  if (isPending) return <SectionsSkeleton />;
  if (isError) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border border-border bg-card p-6">
        <p>{t("taxonomy.loadError")}</p>
        <Button variant="outline" className="min-h-11" onClick={() => void refetch()}>
          <RotateCw className="size-4" aria-hidden />
          {t("taxonomy.retry")}
        </Button>
      </div>
    );
  }
  if (sections.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed border-border bg-card p-10 text-center">
        <FolderTree className="size-10 text-muted-foreground" aria-hidden />
        <p className="max-w-sm text-muted-foreground">{t("taxonomy.sections.empty")}</p>
        <Button asChild className="min-h-11">
          <Link href="/dashboard/sections/new">
            <Plus className="size-4" aria-hidden />
            {t("taxonomy.sections.new")}
          </Link>
        </Button>
      </div>
    );
  }

  const move = (index: number, direction: -1 | 1) => {
    const next = [...sections];
    const [moved] = next.splice(index, 1);
    if (!moved) return;
    next.splice(index + direction, 0, moved);
    reorder.mutate(next);
  };

  return (
    <ol className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
      {sections.map((section, index) => (
        <SectionRow
          key={section.id}
          section={section}
          isFirst={index === 0}
          isLast={index === sections.length - 1}
          disabled={reorder.isPending}
          onMove={(direction) => move(index, direction)}
        />
      ))}
    </ol>
  );
}
