"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isAxiosError } from "axios";
import { articleEditorService } from "../services/article-editor.service";
import type { ArticleLanguage, SaveState, SaveWorkingCopyResult, WorkingCopyPatch } from "../types/article-editor.types";

const DELAY_MS = 3_000;
const backupKey = (id: string, language: string) => `article-draft:${id}:${language}`;

function readBackup(id: string, language: string): WorkingCopyPatch | null {
  try {
    const raw = window.localStorage.getItem(backupKey(id, language));
    return raw ? (JSON.parse(raw) as WorkingCopyPatch) : null;
  } catch {
    return null;
  }
}

function writeBackup(id: string, language: string, patch: WorkingCopyPatch | null): void {
  try {
    if (patch) window.localStorage.setItem(backupKey(id, language), JSON.stringify(patch));
    else window.localStorage.removeItem(backupKey(id, language));
  } catch {
    // Private windows can refuse storage; the server copy still saves.
  }
}

/**
 * Autosave (A-ART-12, spec 03 §3.3): collects changed fields, sends them 3 seconds after the last change
 * (and on blur or leaving), keeps a copy on the device while unsent ("Offline, saved on this device"),
 * and stops on a version conflict so nothing is overwritten.
 */
export function useAutosave(input: {
  id: string;
  language: ArticleLanguage;
  lockToken: string;
  initialVersion: number;
  disabled: boolean;
  onSaved: (result: SaveWorkingCopyResult) => void;
}) {
  const { id, language, lockToken, disabled, onSaved } = input;
  const pending = useRef<WorkingCopyPatch>({});
  const version = useRef(input.initialVersion);
  const timer = useRef<number | undefined>(undefined);
  const [state, setState] = useState<SaveState>("saved");
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [restored] = useState(() => (typeof window === "undefined" ? null : readBackup(id, language)));

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current);
    const patch = pending.current;
    if (disabled || Object.keys(patch).length === 0) return;
    pending.current = {};
    setState("saving");
    try {
      const result = await articleEditorService.saveCopy(id, language, { ...patch, baseVersion: version.current, lockToken });
      version.current = result.workingVersion;
      writeBackup(id, language, Object.keys(pending.current).length ? pending.current : null);
      setSavedAt(new Date(result.savedAt));
      setState("saved");
      onSaved(result);
    } catch (error) {
      pending.current = { ...patch, ...pending.current };
      const status = isAxiosError(error) ? error.response?.status : undefined;
      setState(status === 409 ? "conflict" : status === undefined ? "offline" : "error");
    }
  }, [disabled, id, language, lockToken, onSaved]);

  const change = useCallback(
    (patch: WorkingCopyPatch) => {
      pending.current = { ...pending.current, ...patch };
      writeBackup(id, language, pending.current);
      setState((current) => (current === "conflict" ? current : "saving"));
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void flush(), DELAY_MS);
    },
    [flush, id, language],
  );

  useEffect(() => {
    const retry = () => void flush();
    window.addEventListener("online", retry);
    window.addEventListener("pagehide", retry);
    return () => {
      window.removeEventListener("online", retry);
      window.removeEventListener("pagehide", retry);
      window.clearTimeout(timer.current);
    };
  }, [flush]);

  const discardBackup = useCallback(() => writeBackup(id, language, null), [id, language]);

  return { state, savedAt, change, flush, restored, discardBackup };
}
