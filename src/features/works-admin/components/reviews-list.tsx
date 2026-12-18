"use client";

import Link from "next/link";
import { MessageSquareQuote, Pin, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Switch } from "@/shared/components/ui/switch";
import type { ReviewDto } from "@/shared/contracts/works.contract";
import { useReorderReviews, useReviewDisplay, useReviews } from "../hooks/use-works";
import { SortableRows } from "./sortable-rows";

const nameOf = (review: ReviewDto) => review.reviewerName.ar || review.reviewerName.en;
const quoteOf = (review: ReviewDto) => review.quote.ar || review.quote.en;

/**
 * The reviews list (A-WORK-02): the pinned one first. Showing, pinning and ordering need reviewsShow; the
 * proofreading assistant adds and edits, and sees "Hidden" until the journalist shows a review.
 */
export function ReviewsList({ canShow, canEdit }: { canShow: boolean; canEdit: boolean }) {
  const { t } = useTranslation();
  const { data: reviews, isPending } = useReviews();
  const display = useReviewDisplay();
  const reorder = useReorderReviews();

  return (
    <div className="flex flex-col gap-4">
      {canEdit ? (
        <Button asChild className="min-h-11 self-start">
          <Link href="/dashboard/works/reviews/new">
            <Plus className="size-4" aria-hidden />
            {t("worksAdmin.reviews.add")}
          </Link>
        </Button>
      ) : null}
      {isPending ? (
        <Skeleton className="h-48 w-full rounded-xl" aria-busy="true" />
      ) : !reviews || reviews.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-card p-10 text-center">
          <MessageSquareQuote className="size-10 text-muted-foreground" aria-hidden />
          <p className="max-w-sm text-muted-foreground">{t("worksAdmin.reviews.empty")}</p>
        </div>
      ) : (
        <SortableRows items={reviews} canMove={canShow} label={nameOf} onReorder={(next) => reorder.mutate(next)}>
          {(review) => (
            <div className="flex flex-wrap items-center gap-3">
              <Link href={`/dashboard/works/reviews/${review.id}/edit`} className="flex min-h-11 min-w-0 flex-1 flex-col justify-center gap-0.5">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold" dir="auto">
                    {nameOf(review)}
                  </span>
                  {!review.hasPermission ? <Badge variant="destructive">{t("worksAdmin.reviews.noPermission")}</Badge> : null}
                  {!review.isVisible ? <Badge variant="outline">{t("worksAdmin.reviews.hidden")}</Badge> : null}
                </span>
                <span className="line-clamp-1 text-sm text-muted-foreground" dir="auto">
                  “{quoteOf(review)}”{review.workTitle ? ` · ${review.workTitle}` : ""}
                </span>
              </Link>
              {canShow ? (
                <>
                  <label className="flex min-h-11 items-center gap-2 text-sm">
                    <Switch checked={review.isVisible} disabled={!review.hasPermission} onCheckedChange={(isVisible) => display.mutate({ id: review.id, isVisible })} aria-label={t("worksAdmin.reviews.shown", { name: nameOf(review) })} />
                    <span className="hidden sm:inline">{t("worksAdmin.works.shownShort")}</span>
                  </label>
                  <Button type="button" variant="ghost" size="icon" className="size-11" disabled={!review.isVisible} aria-pressed={review.isPinned} aria-label={t("worksAdmin.reviews.pin", { name: nameOf(review) })} onClick={() => display.mutate({ id: review.id, isPinned: !review.isPinned })}>
                    <Pin className={review.isPinned ? "size-4 fill-current text-primary" : "size-4"} aria-hidden />
                  </Button>
                </>
              ) : null}
            </div>
          )}
        </SortableRows>
      )}
    </div>
  );
}
