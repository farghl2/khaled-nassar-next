"use client";

import { useState, type FormEvent } from "react";
import { MessageSquareQuote, Save, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FormCard, TextField } from "@/shared/components/common/form-fields";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Label } from "@/shared/components/ui/label";
import type { ReviewDto } from "@/shared/contracts/works.contract";
import { useSaveReview } from "../hooks/use-review-form";
import { useWorks } from "../hooks/use-works";
import { useWorksFieldErrors } from "../hooks/use-works-errors";
import { BilingualFields } from "./bilingual-fields";

type Text = { ar: string; en: string };
const EMPTY: Text = { ar: "", en: "" };

/** "Add review" and "Edit review" (A-WORK-02, spec 10 §8). Saved hidden unless reviewsShow ticks "Show on the site". */
export function ReviewForm({ review, canShow }: { review?: ReviewDto; canShow: boolean }) {
  const { t } = useTranslation();
  const { data: works } = useWorks();
  const [name, setName] = useState<Text>(review?.reviewerName ?? EMPTY);
  const [role, setRole] = useState<Text>(review?.reviewerRole ?? EMPTY);
  const [quote, setQuote] = useState<Text>(review?.quote ?? EMPTY);
  const [workId, setWorkId] = useState(review?.workId ?? "");
  const [reviewDate, setReviewDate] = useState(review?.reviewDate ?? "");
  const [hasPermission, setHasPermission] = useState(review?.hasPermission ?? false);
  const [showNow, setShowNow] = useState(false);
  const save = useSaveReview(review?.id);
  const errors = useWorksFieldErrors(save.error);
  const setter = (set: (update: (current: Text) => Text) => void) => (language: "ar" | "en", value: string) => set((current) => ({ ...current, [language]: value }));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = { workId: workId || null, reviewerName: name, reviewerRole: role, quote, reviewDate: reviewDate || null, hasPermission };
    save.mutate({ fields, ...(review ? { wasVisible: review.isVisible } : canShow ? { isVisible: showNow } : {}) });
  };

  return (
    <form className="flex flex-col gap-4 pb-20 sm:pb-0" onSubmit={submit} noValidate>
      <FormCard title={t("worksAdmin.cards.review")} icon={<MessageSquareQuote className="size-4 text-primary" aria-hidden />}>
        <BilingualFields field="reviewerName" label={t("worksAdmin.fields.reviewerName")} values={name} onChange={setter(setName)} errors={errors} />
        <BilingualFields field="reviewerRole" label={t("worksAdmin.fields.reviewerRole")} values={role} onChange={setter(setRole)} errors={errors} />
        <BilingualFields field="quote" label={t("worksAdmin.fields.quote")} values={quote} onChange={setter(setQuote)} errors={errors} multiline />
        <div className="space-y-1.5">
          <Label htmlFor="review-work">{t("worksAdmin.fields.work")}</Label>
          <select id="review-work" value={workId} onChange={(event) => setWorkId(event.target.value)} className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm">
            <option value="">{t("worksAdmin.fields.noWork")}</option>
            {works?.map((work) => (
              <option key={work.id} value={work.id}>
                {work.title[work.bookLanguage]}
              </option>
            ))}
          </select>
        </div>
        <TextField id="work-reviewDate" label={t("worksAdmin.fields.reviewDate")} value={reviewDate} onChange={setReviewDate} ltr optional hint={t("worksAdmin.fields.reviewDateHint")} {...(errors.reviewDate ? { error: errors.reviewDate } : {})} />
      </FormCard>
      <FormCard title={t("worksAdmin.cards.permission")} icon={<ShieldCheck className="size-4 text-primary" aria-hidden />}>
        <label className="flex min-h-11 items-start gap-3 text-sm sm:col-span-2">
          <Checkbox checked={hasPermission} onCheckedChange={(on) => setHasPermission(on === true)} aria-invalid={Boolean(errors.hasPermission)} className="mt-0.5" />
          <span>{t("worksAdmin.fields.hasPermission")}</span>
        </label>
        {errors.hasPermission ? <p className="text-xs text-destructive sm:col-span-2">{errors.hasPermission}</p> : null}
        {!review && canShow ? (
          <label className="flex min-h-11 items-center gap-3 text-sm sm:col-span-2">
            <Checkbox checked={showNow} disabled={!hasPermission} onCheckedChange={(on) => setShowNow(on === true)} />
            {t("worksAdmin.fields.showNow")}
          </label>
        ) : null}
        {review?.isVisible && !canShow ? <p className="text-sm text-muted-foreground sm:col-span-2">{t("worksAdmin.reviews.editHides")}</p> : null}
      </FormCard>
      <div data-action-bar className="fixed inset-x-0 bottom-(--dashboard-bottom-bar) z-10 border-t border-border bg-background p-3 sm:static sm:border-0 sm:bg-transparent sm:p-0">
        <Button type="submit" className="min-h-11 w-full sm:w-auto" disabled={save.isPending}>
          <Save className="size-4" aria-hidden />
          {save.isPending ? t("worksAdmin.saving") : t("worksAdmin.save")}
        </Button>
      </div>
    </form>
  );
}
