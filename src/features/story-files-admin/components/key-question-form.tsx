"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CircleHelp, Newspaper, Save } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FormCard } from "@/shared/components/common/form-fields";
import { Button } from "@/shared/components/ui/button";
import type { KeyQuestionAdminDto } from "@/shared/contracts/story-files.contract";
import { useFieldErrors } from "../hooks/use-field-errors";
import { useFileMutation } from "../hooks/use-story-files";
import type { PickedArticle, StoryFileSlots } from "../lib/story-file-slots";
import { storyFilesService } from "../services/story-files.service";
import { CountedField } from "./counted-field";

type QuestionValues = { questionAr: string; answerAr: string; questionEn: string; answerEn: string };
const clean = (value: string) => (value.trim() ? value.trim() : null);

/** Add or edit a key question (spec 05 §8 `key-question-form`): question and answer per language and a supporting article. */
export function KeyQuestionForm({ fileId, question, renderArticlePicker }: { fileId: string; question?: KeyQuestionAdminDto } & Pick<StoryFileSlots, "renderArticlePicker">) {
  const { t } = useTranslation();
  const router = useRouter();
  const [values, setValues] = useState<QuestionValues>({
    questionAr: question?.questionAr ?? "",
    answerAr: question?.answerAr ?? "",
    questionEn: question?.questionEn ?? "",
    answerEn: question?.answerEn ?? "",
  });
  const [article, setArticle] = useState<PickedArticle | null>(question ? { id: question.supportingArticle.id, title: question.supportingArticle.title ?? "" } : null);
  const [missingArticle, setMissingArticle] = useState(false);
  const save = useFileMutation(
    fileId,
    (input: QuestionValues & { supportingArticleId: string }) => {
      const payload = { questionAr: clean(input.questionAr), answerAr: clean(input.answerAr), questionEn: clean(input.questionEn), answerEn: clean(input.answerEn), supportingArticleId: input.supportingArticleId };
      return question ? storyFilesService.updateQuestion(fileId, question.id, payload) : storyFilesService.addQuestion(fileId, payload);
    },
    question ? "storyFiles.toasts.questionSaved" : "storyFiles.toasts.questionAdded",
  );
  const errors = useFieldErrors(save.error);
  const set = (field: keyof QuestionValues) => (value: string) => setValues((current) => ({ ...current, [field]: value }));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!article) {
      setMissingArticle(true);
      document.getElementById("question-article")?.focus();
      return;
    }
    save.mutate({ ...values, supportingArticleId: article.id }, { onSuccess: () => router.push(`/dashboard/files/${fileId}`) });
  };
  const articleError = missingArticle && !article ? t("storyFiles.questions.articleRequired") : errors.supportingArticleId;

  return (
    <form className="flex flex-col gap-4 pb-20 sm:pb-0" onSubmit={submit} noValidate>
      {(["Ar", "En"] as const).map((suffix) => (
        <FormCard key={suffix} title={t(`storyFiles.questions.card${suffix}`)} icon={<CircleHelp className="size-4 text-primary" aria-hidden />}>
          <div className="sm:col-span-2">
            <CountedField id={`question-question${suffix}`} label={t("storyFiles.questions.question")} value={values[`question${suffix}`]} onChange={set(`question${suffix}`)} max={160} error={errors[`question${suffix}`]} optional ltr={suffix === "En"} />
          </div>
          <div className="sm:col-span-2">
            <CountedField id={`question-answer${suffix}`} label={t("storyFiles.questions.answer")} value={values[`answer${suffix}`]} onChange={set(`answer${suffix}`)} max={400} error={errors[`answer${suffix}`]} optional multiline ltr={suffix === "En"} hint={t("storyFiles.questions.answerHint")} />
          </div>
        </FormCard>
      ))}
      <FormCard title={t("storyFiles.questions.article")} icon={<Newspaper className="size-4 text-primary" aria-hidden />}>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          {renderArticlePicker ? renderArticlePicker({ id: "question-article", value: article, onChange: (next) => (setArticle(next), setMissingArticle(false)) }) : <p className="text-sm">{article?.title}</p>}
          {question && article?.id === question.supportingArticle.id ? (
            <p className="text-xs text-muted-foreground">
              {question.supportingArticle.publishedIn.length > 0
                ? t("storyFiles.questions.publishedIn", { languages: question.supportingArticle.publishedIn.map((language) => t(`storyFiles.languages.${language}`)).join("، ") })
                : t("storyFiles.questions.notPublished")}
            </p>
          ) : null}
          {articleError ? <p className="text-xs text-destructive" role="alert">{articleError}</p> : null}
        </div>
      </FormCard>
      <div data-action-bar className="fixed inset-x-0 bottom-(--dashboard-bottom-bar) z-10 border-t border-border bg-background p-3 sm:static sm:border-0 sm:bg-transparent sm:p-0">
        <Button type="submit" className="min-h-11 w-full sm:w-auto" disabled={save.isPending}>
          <Save className="size-4" aria-hidden />
          {save.isPending ? t("storyFiles.saving") : question ? t("storyFiles.save") : t("storyFiles.questions.add")}
        </Button>
      </div>
    </form>
  );
}
