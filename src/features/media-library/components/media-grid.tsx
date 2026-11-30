"use client";

import Link from "next/link";
import { AlertCircle, FilterX, Images, Plus, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import type { MediaItem } from "../types/media.types";
import { MediaCard } from "./media-card";

interface MediaGridProps {
  items: MediaItem[];
  isLoading: boolean;
  isError: boolean;
  hasActiveFilters: boolean;
  canUpload?: boolean;
  onRetry: () => void;
  onClearFilters?: () => void;
  onSelect?: (item: MediaItem) => void;
}

export function MediaGrid({
  items,
  isLoading,
  isError,
  hasActiveFilters,
  canUpload = true,
  onRetry,
  onClearFilters,
  onSelect,
}: MediaGridProps) {
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, idx) => (
          <Card key={idx} className="overflow-hidden">
            <Skeleton className="aspect-4/3 w-full rounded-none" />
            <CardContent className="space-y-2 p-3">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/3" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
          <AlertCircle className="size-10 text-destructive" aria-hidden />
          <p className="text-sm font-medium text-foreground">{t("media.messages.loadError")}</p>
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            <RefreshCw className="size-4" aria-hidden />
            {t("media.actions.retry")}
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (items.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
          {hasActiveFilters ? (
            <>
              <FilterX className="size-10 text-muted-foreground" aria-hidden />
              <p className="text-base font-medium text-foreground">{t("media.empty.noResultsTitle")}</p>
              <p className="text-sm text-muted-foreground">{t("media.empty.noResultsDescription")}</p>
              {onClearFilters ? (
                <Button type="button" variant="outline" size="sm" onClick={onClearFilters}>
                  {t("media.actions.clearFilters")}
                </Button>
              ) : null}
            </>
          ) : (
            <>
              <Images className="size-10 text-muted-foreground" aria-hidden />
              <p className="text-base font-medium text-foreground">{t("media.empty.title")}</p>
              <p className="text-sm text-muted-foreground">{t("media.empty.description")}</p>
              {!onSelect && canUpload ? (
                <Button asChild size="sm">
                  <Link href="/dashboard/media/new">
                    <Plus className="size-4" aria-hidden />
                    {t("media.actions.upload")}
                  </Link>
                </Button>
              ) : null}
            </>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {items.map((item) => (
        <MediaCard key={item.id} item={item} onSelect={onSelect} />
      ))}
    </div>
  );
}
