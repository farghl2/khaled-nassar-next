"use client";

import Link from "next/link";
import { ArrowDown, ArrowUp, CircleHelp, Pencil, Plus, Trash2, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import type { StoryFileEditorViewDto } from "@/shared/contracts/story-files.contract";
import { useFileMutation } from "../hooks/use-story-files";
import { storyFilesService } from "../services/story-files.service";

const LIMIT = 8;
const SUGGESTED = 3;

/** Key questions in order, with up/down, edit and remove (spec 05 §8 "Key questions"). */
export function QuestionsCard({ file }: { file: StoryFileEditorViewDto }) {
  const { t, i18n } = useTranslation();
  const ui = i18n.language;
  const reorder = useFileMutation(file.id, (ids: string[]) => storyFilesService.reorderQuestions(file.id, ids));
  const remove = useFileMutation(file.id, (questionId: string) => storyFilesService.removeQuestion(file.id, questionId), "storyFiles.toasts.questionRemoved");
  const ids = file.questions.map((question) => question.id);
  const move = (index: number, by: -1 | 1) => {
    const next = [...ids];
    [next[index], next[index + by]] = [next[index + by]!, next[index]!];
    reorder.mutate(next);
  };
  const full = file.questions.length >= LIMIT;

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4" aria-labelledby="file-questions-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="file-questions-title" className="flex items-center gap-2 font-semibold">
          <CircleHelp className="size-4 text-primary" aria-hidden />
          {t("storyFiles.cards.questions")} <span className="text-sm font-normal text-muted-foreground">{file.questions.length} / {LIMIT}</span>
        </h2>
        {full ? (
          <span className="text-xs text-muted-foreground">{t("storyFiles.questions.limit", { count: LIMIT })}</span>
        ) : (
          <Button asChild variant="outline" className="min-h-11">
            <Link href={`/dashboard/files/${file.id}/questions/new`}><Plus className="size-4" aria-hidden />{t("storyFiles.questions.add")}</Link>
          </Button>
        )}
      </div>
      {file.questions.length < SUGGESTED ? <p className="text-xs text-muted-foreground">{t("storyFiles.questions.hint")}</p> : null}
      {file.questions.length > 0 ? (
        <ol className="divide-y divide-border rounded-lg border border-border">
          {file.questions.map((question, index) => {
            const text = (ui === "en" ? question.questionEn || question.questionAr : question.questionAr || question.questionEn) ?? "";
            return (
              <li key={question.id} className="flex flex-wrap items-center gap-2 p-3">
                <div className="min-w-0 flex-[1_1_14rem]">
                  <p className="font-medium">{text}</p>
                  <p className="text-xs text-muted-foreground">{t("storyFiles.questions.source", { title: question.supportingArticle.title ?? t("storyFiles.untitled") })}</p>
                  {question.warnings.map((warning) => (
                    <p key={warning} className="mt-1 flex items-center gap-1 text-xs text-warning">
                      <TriangleAlert className="size-3.5" aria-hidden />
                      {t(`storyFiles.questions.warnings.${warning}`)}
                    </p>
                  ))}
                </div>
                <div className="flex items-center gap-1">
                  <Button type="button" variant="ghost" size="icon" className="size-11" disabled={index === 0 || reorder.isPending} onClick={() => move(index, -1)} aria-label={`${t("storyFiles.moveUp")}: ${text}`}>
                    <ArrowUp className="size-4" aria-hidden />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" className="size-11" disabled={index === file.questions.length - 1 || reorder.isPending} onClick={() => move(index, 1)} aria-label={`${t("storyFiles.moveDown")}: ${text}`}>
                    <ArrowDown className="size-4" aria-hidden />
                  </Button>
                  <Button asChild variant="ghost" size="icon" className="size-11">
                    <Link href={`/dashboard/files/${file.id}/questions/${question.id}`} aria-label={`${t("storyFiles.edit")}: ${text}`}><Pencil className="size-4" aria-hidden /></Link>
                  </Button>
                  <Button type="button" variant="ghost" size="icon" className="size-11 text-destructive" disabled={remove.isPending} onClick={() => remove.mutate(question.id)} aria-label={`${t("storyFiles.remove")}: ${text}`}>
                    <Trash2 className="size-4" aria-hidden />
                  </Button>
                </div>
              </li>
            );
          })}
        </ol>
      ) : null}
    </section>
  );
}
