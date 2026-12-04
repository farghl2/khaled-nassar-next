"use client";

import { useParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Can, NoAccessScreen } from "@/features/current-actor";
import { KeyQuestionForm, useStoryFile } from "@/features/story-files-admin";
import { PageHeader } from "@/shared/components/common/page-header";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { renderArticlePicker } from "./slots";

/** `/dashboard/files/[id]/questions/new` and `/questions/[questionId]`. */
export function DashboardKeyQuestionPage() {
  const { t } = useTranslation();
  const params = useParams<{ id: string; questionId?: string }>();
  const id = params?.id ?? "";
  const questionId = params?.questionId;
  const { data: file, isPending } = useStoryFile(id);
  const question = questionId ? file?.questions.find((item) => item.id === questionId) : undefined;
  return (
    <Can permission="files" fallback={<NoAccessScreen />}>
      <div className="flex w-full flex-col gap-5">
        <PageHeader title={questionId ? t("storyFiles.questions.editTitle") : t("storyFiles.questions.newTitle")} back={{ href: `/dashboard/files/${id}`, label: t("storyFiles.backToFile") }} />
        {questionId && isPending ? (
          <Skeleton className="h-64 w-full rounded-xl" />
        ) : questionId && !question ? (
          <p>{t("storyFiles.errors.KEY_QUESTION_NOT_FOUND")}</p>
        ) : (
          <KeyQuestionForm fileId={id} question={question} renderArticlePicker={renderArticlePicker} />
        )}
      </div>
    </Can>
  );
}
