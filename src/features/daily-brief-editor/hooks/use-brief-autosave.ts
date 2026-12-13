"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { useTranslation } from "react-i18next";
import { queryKeys } from "@/shared/api/query-keys";
import type { BriefDto } from "@/shared/contracts/brief.contract";
import { apiErrorOf } from "@/shared/lib/api-error";
import { clearDraft, readDraft, useSaveDraft } from "@/shared/utils/form-draft";
import { isUnfinished, itemsFromBrief, matchesSaved, savePayload, type EditableItem } from "../lib/brief-items";
import { briefService } from "../services/brief.service";
import { briefErrorMessage } from "./brief-error-message";

/** Spec 06 §8.1: autosave 2 seconds after the last change. */
const DELAY_MS = 2_000;

/**
 * saved: the server has every complete item · pending: changes wait for the 2 seconds · saving · offline:
 * kept on this device until the connection is back · failed: the server refused (message in `failure`) ·
 * changed: someone else saved this brief (BRIEF_CHANGED); nothing is sent until the page is reloaded.
 */
export type BriefSaveState = "saved" | "pending" | "saving" | "offline" | "failed" | "changed";

type KeptBrief = { version: string; items: EditableItem[] };

/** The draft kept on this device, used only while the server copy is the one it started from. */
function keptDraft(brief: BriefDto): EditableItem[] | null {
  const kept = readDraft<KeptBrief>(`brief:${brief.id}`);
  if (!kept || kept.version !== brief.version || !Array.isArray(kept.items)) return null;
  return !matchesSaved(kept.items, brief) || kept.items.some(isUnfinished) ? kept.items : null;
}

/**
 * The brief editor's items with autosave (spec 06 §8.1 useSaveBrief): changes are sent 2 seconds after the
 * last one with the loaded version, kept on the device while unsent (A-FORM-01), and stop on a conflict.
 */
export function useBriefAutosave(brief: BriefDto) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const draftKey = `brief:${brief.id}`;
  const [restored] = useState(() => keptDraft(brief));
  const [items, setItemsState] = useState<EditableItem[]>(() => restored ?? itemsFromBrief(brief));
  const [state, setState] = useState<BriefSaveState>(restored ? "pending" : "saved");
  const [failure, setFailure] = useState<string | null>(null);
  const latest = useRef(items);
  const saved = useRef(brief);
  const inFlight = useRef(false);
  const conflict = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  /** The latest `flush`, so a save that finishes behind newer changes can schedule the next one. */
  const flushLater = useRef<() => void>(() => {});

  // Kept while anything isn't on the server: unsent changes, or an item still being written.
  const keep = state !== "saved" || items.some(isUnfinished);
  useSaveDraft<KeptBrief>(draftKey, { version: brief.version, items }, keep);

  // A status change (publish, schedule…) brings a new version with the same items: later saves start from it.
  useEffect(() => {
    if (!inFlight.current && matchesSaved(itemsFromBrief(saved.current), brief)) saved.current = brief;
  }, [brief]);

  /** Sends the complete items now; true when the server has them all afterwards. */
  const flush = useCallback(async (): Promise<boolean> => {
    window.clearTimeout(timer.current);
    if (conflict.current || inFlight.current) return false;
    const sent = latest.current;
    if (matchesSaved(sent, saved.current)) {
      setState("saved");
      if (!sent.some(isUnfinished)) clearDraft(draftKey);
      return true;
    }
    inFlight.current = true;
    setState("saving");
    try {
      const result = await briefService.save(brief.id, { version: saved.current.version, items: savePayload(sent) });
      saved.current = result;
      queryClient.setQueryData(queryKeys.briefs.detail(brief.id), result);
      void queryClient.invalidateQueries({ queryKey: [...queryKeys.briefs.all, "list"] });
      setFailure(null);
      const upToDate = matchesSaved(latest.current, result);
      setState(upToDate ? "saved" : "pending");
      if (upToDate && !latest.current.some(isUnfinished)) clearDraft(draftKey);
      else timer.current = window.setTimeout(() => flushLater.current(), DELAY_MS);
      return upToDate;
    } catch (error) {
      const status = isAxiosError(error) ? error.response?.status : undefined;
      if (apiErrorOf(error).code === "BRIEF_CHANGED") {
        conflict.current = true;
        setState("changed");
      } else if (status === undefined) {
        setState("offline");
      } else {
        setState("failed");
        setFailure(briefErrorMessage(t, error));
      }
      return false;
    } finally {
      inFlight.current = false;
    }
  }, [brief.id, draftKey, queryClient, t]);

  useEffect(() => {
    flushLater.current = () => void flush();
  }, [flush]);

  const setItems = useCallback(
    (next: EditableItem[]) => {
      latest.current = next;
      setItemsState(next);
      if (conflict.current) return;
      setState("pending");
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void flush(), DELAY_MS);
    },
    [flush],
  );

  /** After a conflict: drop this device's changes and load what was saved. */
  const reload = useCallback(async () => {
    window.clearTimeout(timer.current);
    clearDraft(draftKey);
    const fresh = await queryClient.fetchQuery({ queryKey: queryKeys.briefs.detail(brief.id), queryFn: () => briefService.get(brief.id), staleTime: 0 });
    saved.current = fresh;
    conflict.current = false;
    latest.current = itemsFromBrief(fresh);
    setItemsState(latest.current);
    setFailure(null);
    setState("saved");
  }, [brief.id, draftKey, queryClient]);

  // Back online or leaving the page: send what is waiting.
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

  return { items, setItems, state, failure, restored: restored !== null, flush, reload };
}

export type BriefAutosave = ReturnType<typeof useBriefAutosave>;
