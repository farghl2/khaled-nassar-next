"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { useArticle, useSaveVersion } from "../hooks/use-article";
import { useEditorState } from "../hooks/use-editor-state";
import type { ArticleEditorView as View, ArticleLanguage, EditorSlots, EditorTranslation } from "../types/article-editor.types";
import { EditorBanners } from "./editor-banners";
import { EditorTopBar } from "./editor-top-bar";
import { PublishButton } from "./publish-button";
import { ReviewButtons } from "./review-buttons";
import { StatusLine } from "./status-line";
import { ArticleActionsMenu } from "./article-actions-menu";
import { useMarkUpToDate } from "../hooks/use-live-actions";
import { SeoPane } from "./seo-pane";
import { SettingsPane } from "./settings-pane";
import { WritePane } from "./write-pane";
import { OriginalPane } from "./original-pane";

type Tab = "write" | "settings" | "seo";
const SETTINGS_FIELDS = new Set(["sectionId", "type", "featuredImageId", "sponsorName"]);

function OpenEditor({ article, translation, renderMediaPicker, renderTagPicker, renderStoryFilePicker, renderBreakingNotice }: { article: View; translation: EditorTranslation } & EditorSlots) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>("write");
  const [showOriginal, setShowOriginal] = useState(false);
  const original = article.translations.find((item) => item.language !== translation.language);
  const state = useEditorState(article, translation);
  const saveVersion = useSaveVersion(article.id, translation.language);
  const markUpToDate = useMarkUpToDate(article.id, translation.language);
  const jump = (field: string) => {
    setTab(field === "slug" ? "seo" : SETTINGS_FIELDS.has(field) ? "settings" : "write");
    window.setTimeout(() => {
      const target = document.getElementById(field) ?? document.querySelector(`[data-field="${field}"]`);
      target?.scrollIntoView({ block: "center" });
      if (target instanceof HTMLElement) target.focus({ preventScroll: true });
    }, 50);
  };
  const pane = (name: Tab) => (tab === name ? "flex" : "hidden min-[1100px]:flex");

  return (
    <div className="flex flex-col gap-4 pb-24 sm:pb-0">
      <EditorTopBar state={state.autosave.state} savedAt={state.autosave.savedAt} readOnly={state.readOnly} saving={saveVersion.isPending} onSaveVersion={() => void state.autosave.flush().then(() => saveVersion.mutate(undefined))}>
        {/* Review and publish don't need the edit lock: a reviewer can act while the writer has it open. */}
        {article.can.edit ? (
          <PublishButton
            article={article}
            translation={translation}
            missing={state.checks.requirements.length}
            beforePublish={state.autosave.flush}
            onMissing={() => state.checks.requirements[0] && jump(state.checks.requirements[0].field)}
            breakingNotice={renderBreakingNotice?.({ language: translation.language })}
          />
        ) : null}
        {article.can.edit ? (
          <ReviewButtons article={article} translation={translation} missing={state.checks.requirements.length} beforeSubmit={state.autosave.flush} onMissing={() => state.checks.requirements[0] && jump(state.checks.requirements[0].field)} />
        ) : null}
        <ArticleActionsMenu article={article} translation={translation} />
      </EditorTopBar>
      <StatusLine article={article} translation={translation} />
      <EditorBanners archived={Boolean(article.archivedAt)} lockHeldBy={state.lockHeldBy} conflict={state.autosave.state === "conflict"} hasBackup={Boolean(state.autosave.restored)} drift={Boolean(translation.originalChangedAt)} refreshFailed={translation.refreshFailed} onMarkUpToDate={() => markUpToDate.mutate(undefined)} onRestoreBackup={state.restoreBackup} onReload={state.reload} />
      <div role="tablist" className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1 min-[1100px]:hidden">
        {(["write", "settings", "seo"] as const).map((name) => (
          <Button key={name} role="tab" type="button" aria-selected={tab === name} variant={tab === name ? "default" : "ghost"} className="min-h-11" onClick={() => setTab(name)}>
            {t(`editor.tabs.${name}`)}
            {name === "settings" && state.checks.requirements.length ? <span className="rounded-full bg-warning-soft px-1.5 text-xs text-warning">{state.checks.requirements.length}</span> : null}
          </Button>
        ))}
      </div>
      <div className="grid gap-5 min-[1100px]:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-5">
          {showOriginal && original ? <OriginalPane original={original} /> : null}
          <div className={`${pane("write")} flex-col`}>
            <WritePane copy={state.copy} type={article.type} wordCount={state.checks.wordCount} readOnly={state.readOnly} dir={translation.language === "ar" ? "rtl" : "ltr"} onChange={state.change} renderMediaPicker={renderMediaPicker} />
          </div>
          <div className={`${pane("seo")} flex-col`}>
            <SeoPane article={article} translation={translation} copy={state.copy} readOnly={state.readOnly} onChange={state.change} />
          </div>
        </div>
        <div className={`${pane("settings")} flex-col`}>
          <SettingsPane article={article} language={translation.language} showOriginal={showOriginal} onToggleOriginal={() => setShowOriginal((value) => !value)} checks={state.checks} readOnly={state.readOnly} onJump={jump} renderMediaPicker={renderMediaPicker} renderTagPicker={renderTagPicker} renderStoryFilePicker={renderStoryFilePicker} />
        </div>
      </div>
    </div>
  );
}

/** The article editor (A-ART-12): desktop writing area + settings panel; phone Write / Settings / SEO tabs. */
export function ArticleEditorView({ id, language, renderMediaPicker, renderTagPicker, renderStoryFilePicker, renderBreakingNotice }: { id: string; language: ArticleLanguage } & EditorSlots) {
  const { t } = useTranslation();
  const { data, isPending, isError, refetch } = useArticle(id);
  if (isPending) return <Skeleton className="h-[70dvh] w-full rounded-lg" aria-busy="true" />;
  if (isError) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border border-border bg-card p-8 text-center">
        <p>{t("articles.states.error")}</p>
        <Button type="button" onClick={() => void refetch()}>{t("articles.actions.retry")}</Button>
      </div>
    );
  }
  const translation = data.translations.find((item) => item.language === language);
  if (!translation) return <p className="rounded-lg border border-border bg-card p-6">{t("editor.noTranslation")}</p>;
  return <OpenEditor key={`${id}:${language}`} article={data} translation={translation} renderMediaPicker={renderMediaPicker} renderTagPicker={renderTagPicker} renderStoryFilePicker={renderStoryFilePicker} renderBreakingNotice={renderBreakingNotice} />;
}
