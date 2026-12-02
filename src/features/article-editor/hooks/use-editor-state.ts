"use client";

import { useCallback, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/query-keys";
import type { ArticleEditorView, EditorTranslation, SaveWorkingCopyResult, WorkingCopyDto, WorkingCopyPatch } from "../types/article-editor.types";
import { useAutosave } from "./use-autosave";
import { useEditLock, useTabToken } from "./use-edit-lock";

/**
 * The working copy of one language while it is open: local edits show at once, autosave sends them,
 * and the server's requirement and readiness checks come back with every save.
 */
export function useEditorState(article: ArticleEditorView, translation: EditorTranslation) {
  const queryClient = useQueryClient();
  const token = useTabToken();
  const editable = article.can.edit;
  const lock = useEditLock(article.id, translation.language, token, editable);
  const [copy, setCopy] = useState<WorkingCopyDto>(translation.copy);
  const [checks, setChecks] = useState({ requirements: translation.requirements, answerReadiness: translation.answerReadiness, wordCount: translation.wordCount });

  const onSaved = useCallback(
    (result: SaveWorkingCopyResult) => {
      setChecks({ requirements: result.requirements, answerReadiness: result.answerReadiness, wordCount: result.wordCount });
      queryClient.setQueryData<ArticleEditorView>(queryKeys.articles.detail(article.id), (current) =>
        current
          ? {
              ...current,
              translations: current.translations.map((item) =>
                item.language === translation.language
                  ? { ...item, workingVersion: result.workingVersion, hasUnpublishedChanges: result.hasUnpublishedChanges, requirements: result.requirements, answerReadiness: result.answerReadiness }
                  : item,
              ),
            }
          : current,
      );
    },
    [article.id, queryClient, translation.language],
  );

  const readOnly = !editable || lock.readOnly;
  const autosave = useAutosave({ id: article.id, language: translation.language, lockToken: token, initialVersion: translation.workingVersion, disabled: readOnly, onSaved });

  const change = useCallback(
    (patch: WorkingCopyPatch) => {
      setCopy((current) => ({ ...current, ...patch }) as WorkingCopyDto);
      autosave.change(patch);
    },
    [autosave],
  );

  const restoreBackup = useCallback(() => {
    if (autosave.restored) change(autosave.restored);
  }, [autosave.restored, change]);

  const reload = useCallback(() => {
    autosave.discardBackup();
    window.location.reload();
  }, [autosave]);

  return { copy, change, checks, readOnly, lockHeldBy: lock.heldBy, autosave, restoreBackup, reload };
}
