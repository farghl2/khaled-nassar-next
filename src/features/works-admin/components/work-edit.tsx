"use client";

import { useTranslation } from "react-i18next";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { useDeleteWork, useWork } from "../hooks/use-works";
import type { WorksSlots } from "../lib/work-values";
import { DeleteCard } from "./delete-card";
import { WorkForm } from "./work-form";

/** "Edit work": the form, then Delete (its reviews stay, without the book link). */
export function WorkEdit({ id, renderImagePicker }: { id: string } & WorksSlots) {
  const { t } = useTranslation();
  const { data: work, isPending } = useWork(id);
  const remove = useDeleteWork(id);
  if (isPending) return <Skeleton className="h-96 w-full rounded-xl" aria-busy="true" />;
  if (!work) return <p className="text-muted-foreground">{t("worksAdmin.errors.notFound")}</p>;
  return (
    <div className="flex flex-col gap-4">
      <WorkForm work={work} renderImagePicker={renderImagePicker} />
      <DeleteCard
        id="work"
        text={t("worksAdmin.works.deleteText")}
        confirmText={work.linkedReviews > 0 ? t("worksAdmin.works.deleteConfirmLinked", { count: work.linkedReviews }) : t("worksAdmin.works.deleteConfirm")}
        busy={remove.isPending}
        onDelete={() => remove.mutate()}
      />
    </div>
  );
}
