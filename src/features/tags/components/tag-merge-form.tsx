"use client";

import { useState } from "react";
import { GitMerge, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import type { TagAdminDto } from "@/shared/contracts/tags.contract";
import { useMergeTags } from "../hooks/use-tags";
import { TagKindBadge } from "./tag-kind-badge";
import { TagPicker, type PickedTag } from "./tag-picker";

/** Merge page body (spec 04 §8): the tag being merged, the tag to keep, a plain summary, then Merge. */
export function TagMergeForm({ tag }: { tag: TagAdminDto }) {
  const { t, i18n } = useTranslation();
  const [kept, setKept] = useState<PickedTag[]>([]);
  const merge = useMergeTags();
  const name = (item: { nameAr: string; nameEn: string }) => (i18n.language === "en" ? item.nameEn : item.nameAr);
  const target = kept[0];
  const keptSlug = target?.slug ?? "";

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <GitMerge className="size-4 text-primary" aria-hidden />
          {t("taxonomy.tags.merge.title")}
        </CardTitle>
        <p className="text-sm text-muted-foreground">{t("taxonomy.tags.merge.description")}</p>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2 rounded-md bg-muted p-3">
          <span className="text-sm text-muted-foreground">{t("taxonomy.tags.merge.merged")}:</span>
          <span className="font-semibold">{name(tag)}</span>
          <TagKindBadge kind={tag.kind} />
        </div>
        <TagPicker id="merge-keep" mode="single" value={kept} onChange={setKept} excludeIds={[tag.id]} label={t("taxonomy.tags.merge.keep")} allowCreate={false} />
        {target ? (
          <p className="flex items-start gap-2 rounded-md bg-warning-soft p-3 text-sm text-foreground">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            {t("taxonomy.tags.merge.summary", { count: tag.articleCount.total, kept: name(target), from: `/ar/tags/${tag.slug}`, to: `/ar/tags/${keptSlug}` })}
          </p>
        ) : null}
        <Button
          variant="destructive"
          className="min-h-11 w-full sm:w-fit"
          disabled={!target || merge.isPending}
          onClick={() => target && merge.mutate({ mergeTagId: tag.id, keepTagId: target.id })}
        >
          <GitMerge className="size-4" aria-hidden />
          {merge.isPending ? t("taxonomy.tags.merge.merging") : t("taxonomy.tags.merge.button")}
        </Button>
      </CardContent>
    </Card>
  );
}
